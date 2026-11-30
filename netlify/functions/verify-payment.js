
const crypto = require("crypto");
const Razorpay = require("razorpay");

exports.handler = async function (event) {
  let paymentCaptured = false;
  let paymentId = null;

  try {
    // ==========================================
    // 1. METHOD CHECK
    // ==========================================

    if (event.httpMethod !== "POST") {
      return response(405, {
        verified: false,
        error: "Method not allowed"
      });
    }

    const body = JSON.parse(event.body || "{}");

    const orderId = body.razorpay_order_id;
    paymentId = body.razorpay_payment_id;
    const signature = body.razorpay_signature;

    if (!orderId || !paymentId || !signature) {
      return response(400, {
        verified: false,
        error: "Missing Razorpay payment details."
      });
    }

    // ==========================================
    // 2. SERVER CREDENTIALS
    // ==========================================

    const secret = process.env.RAZORPAY_KEY_SECRET;
    const keyId = process.env.RAZORPAY_KEY_ID;

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!secret || !keyId) {
      throw new Error("Razorpay credentials are missing.");
    }

    if (!supabaseUrl || !serviceKey) {
      throw new Error("Supabase server credentials are missing.");
    }

    // ==========================================
    // 3. VERIFY RAZORPAY SIGNATURE
    // ==========================================

    const generatedSignature = crypto
      .createHmac("sha256", secret)
      .update(orderId + "|" + paymentId)
      .digest("hex");

    const generatedBuffer = Buffer.from(
      generatedSignature,
      "hex"
    );

    const receivedBuffer = Buffer.from(
      String(signature),
      "hex"
    );

    if (
      generatedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(
        generatedBuffer,
        receivedBuffer
      )
    ) {
      return response(400, {
        verified: false,
        error: "Invalid payment signature."
      });
    }

    // ==========================================
    // 4. FETCH PENDING ORDER FROM SUPABASE
    // ==========================================

    const pendingUrl = new URL(
      `${supabaseUrl}/rest/v1/pending_orders`
    );

    pendingUrl.searchParams.set("select", "*");
    pendingUrl.searchParams.set(
      "razorpay_order_id",
      `eq.${orderId}`
    );

    const pendingResponse = await fetch(pendingUrl, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      }
    });

    const pendingOrders = await pendingResponse.json();

    if (!pendingResponse.ok) {
      console.error(
        "Pending order retrieval error:",
        pendingOrders
      );

      throw new Error("Could not retrieve saved order.");
    }

    if (
      !Array.isArray(pendingOrders) ||
      pendingOrders.length === 0
    ) {
      return response(404, {
        verified: false,
        error: "Order details could not be found."
      });
    }

    const savedOrder = pendingOrders[0];

    if (savedOrder.status === "failed") {
      return response(409, {
        verified: false,
        error: "This order is marked as failed."
      });
    }

    const items = Array.isArray(savedOrder.items)
      ? savedOrder.items
      : [];

    if (!items.length) {
      throw new Error("Saved order has no products.");
    }

    const subtotal = Number(savedOrder.subtotal);
    const deliveryCharge = Number(savedOrder.delivery_charge);
    const finalAmount = Number(savedOrder.final_amount);

    if (
      !Number.isFinite(subtotal) ||
      !Number.isFinite(deliveryCharge) ||
      !Number.isFinite(finalAmount) ||
      finalAmount <= 0
    ) {
      throw new Error("Saved order amount is invalid.");
    }

    // ==========================================
    // 5. CONNECT TO RAZORPAY
    // ==========================================

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: secret
    });

    // ==========================================
    // 6. VERIFY RAZORPAY ORDER
    // ==========================================

    const razorpayOrder =
      await razorpay.orders.fetch(orderId);

    if (
      !razorpayOrder ||
      razorpayOrder.id !== orderId ||
      Number(razorpayOrder.amount) !==
        Math.round(finalAmount * 100) ||
      razorpayOrder.currency !== "INR"
    ) {
      return response(400, {
        verified: false,
        error: "Razorpay order amount does not match."
      });
    }

    // ==========================================
    // 7. VERIFY PAYMENT
    // ==========================================

    const payment =
      await razorpay.payments.fetch(paymentId);

    if (
      !payment ||
      payment.order_id !== orderId
    ) {
      return response(400, {
        verified: false,
        error: "Payment does not belong to this order."
      });
    }

    if (
      Number(payment.amount) !==
        Math.round(finalAmount * 100) ||
      payment.currency !== "INR"
    ) {
      return response(400, {
        verified: false,
        error: "Paid amount does not match the saved order."
      });
    }

    if (payment.status !== "captured") {
      return response(409, {
        verified: false,
        paymentCaptured: false,
        error:
          "Payment is not captured yet. If money was deducted, please contact Mom's Twin Bliss and do not pay again."
      });
    }

    paymentCaptured = true;

    // ==========================================
    // 8. FINALIZE PAYMENT IN ONE DATABASE CALL
    // ==========================================

    const finalizeResponse = await fetch(
      `${supabaseUrl}/rest/v1/rpc/finalize_paid_order`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`
        },
        body: JSON.stringify({
          p_order_id: orderId,
          p_payment_id: paymentId
        })
      }
    );

    const finalizeResult =
      await finalizeResponse.json();

    if (
      !finalizeResponse.ok ||
      finalizeResult?.success !== true
    ) {
      console.error(
        "Order finalization failed:",
        finalizeResult
      );

      // Razorpay captured the money, but the database
      // did not confirm order finalization.
      return response(409, {
        verified: true,
        paymentCaptured: true,
        stockUpdated: false,
        orderSaved: false,
        paymentId,
        error:
          "Payment received, but order processing needs attention. Please do not pay again."
      });
    }

    const stockResult =
      finalizeResult.stock || {};

    const orderResult =
      finalizeResult.order || {};

    if (
      stockResult.success !== true ||
      orderResult.success !== true ||
      !orderResult.order_id
    ) {
      console.error(
        "Unexpected finalization response:",
        finalizeResult
      );

      return response(409, {
        verified: true,
        paymentCaptured: true,
        stockUpdated: false,
        orderSaved: false,
        paymentId,
        error:
          "Payment received, but order processing needs attention. Please do not pay again."
      });
    }

    // ==========================================
    // 9. SUCCESS
    // ==========================================

    console.log(
      "Payment finalized successfully.",
      {
        orderId: orderId,
        paymentId: paymentId,
        databaseOrderId: orderResult.order_id,
        alreadyProcessed:
          stockResult.already_processed === true,
        alreadySaved:
          orderResult.already_saved === true
      }
    );

    return response(200, {
      verified: true,
      paymentCaptured: true,
      stockUpdated: true,
      orderSaved: true,
      orderId: orderResult.order_id,
      razorpayOrderId: orderId,
      paymentId: paymentId,
      subtotal: subtotal,
      deliveryCharge: deliveryCharge,
      finalAmount: finalAmount
    });

  } catch (error) {
    console.error(
      "Payment verification error:",
      error
    );

    // Never tell the customer a captured payment failed.
    if (paymentCaptured) {
      return response(500, {
        verified: true,
        paymentCaptured: true,
        stockUpdated: false,
        orderSaved: false,
        paymentId: paymentId,
        error:
          "Payment was received, but order processing needs attention. Please do not pay again. Contact Mom's Twin Bliss."
      });
    }

    return response(500, {
      verified: false,
      paymentCaptured: false,
      error:
        error.message ||
        "Unable to verify payment."
    });
  }
};


// ==========================================
// JSON RESPONSE
// ==========================================

function response(statusCode, data) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  };
}
