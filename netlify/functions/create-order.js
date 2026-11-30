const Razorpay = require("razorpay");

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return response(405, {
      error: "Method not allowed"
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");

    const customer = body.customer || {};
    const requestedItems = Array.isArray(body.items)
      ? body.items
      : [];

    // ==========================================
    // 1. CUSTOMER VALIDATION
    // ==========================================

    const requiredFields = [
      "name",
      "phone",
      "address",
      "city",
      "state",
      "pincode"
    ];

    for (const field of requiredFields) {
      if (!String(customer[field] || "").trim()) {
        return response(400, {
          error: "Please enter all delivery details."
        });
      }
    }

    // ==========================================
    // 2. CART VALIDATION
    // ==========================================

    if (!requestedItems.length) {
      return response(400, {
        error: "Your cart is empty."
      });
    }

    const quantities = new Map();

    for (const item of requestedItems) {
      const id = Number(item.id);
      const qty = Number(item.qty);

      if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        !Number.isSafeInteger(qty) ||
        qty <= 0
      ) {
        return response(400, {
          error: "Invalid product or quantity."
        });
      }

      quantities.set(
        id,
        (quantities.get(id) || 0) + qty
      );
    }

    const productIds = [...quantities.keys()];

    // ==========================================
    // 3. SUPABASE CONFIGURATION
    // ==========================================

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      throw new Error(
        "Supabase server credentials are missing."
      );
    }

    // ==========================================
    // 4. RAZORPAY CONFIGURATION
    // ==========================================

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error(
        "Razorpay credentials are missing."
      );
    }

    // Test pricing requires Test Mode credentials.
    const testPricing =
      process.env.MTB_TEST_PRICING === "true";

    if (testPricing && !keyId.startsWith("rzp_test_")) {
      throw new Error(
        "Test pricing is enabled, but Razorpay Test Mode credentials are not configured. No order was created."
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret
    });

    // ==========================================
    // 5. FETCH REAL PRODUCTS FROM SUPABASE
    // ==========================================

    const productUrl = new URL(
      `${supabaseUrl}/rest/v1/products`
    );

    productUrl.searchParams.set(
      "select",
      "id,name,price,stock,active"
    );

    productUrl.searchParams.set(
      "id",
      `in.(${productIds.join(",")})`
    );

    const productResponse = await fetch(productUrl, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      }
    });

    const products = await productResponse.json();

    if (!productResponse.ok) {
      console.error(
        "Supabase product error:",
        products
      );

      throw new Error(
        "Could not validate products."
      );
    }

    if (
      !Array.isArray(products) ||
      products.length !== productIds.length
    ) {
      return response(400, {
        error:
          "One or more products are no longer available."
      });
    }

    // ==========================================
    // 6. VALIDATE STOCK AND CALCULATE PRICE
    // ==========================================

    const trustedItems = [];
    let subtotal = 0;

    for (const productId of productIds) {
      const product = products.find(
        p => Number(p.id) === productId
      );

      const qty = quantities.get(productId);

      if (!product || product.active !== true) {
        return response(400, {
          error:
            "A product in your cart is unavailable."
        });
      }

      const stock = Number(product.stock);
      const actualPrice = Number(product.price);

      if (
        !Number.isFinite(actualPrice) ||
        actualPrice <= 0 ||
        !Number.isSafeInteger(stock) ||
        stock < 0
      ) {
        return response(400, {
          error: "Invalid product price or stock."
        });
      }

      if (stock < qty) {
        return response(409, {
          error:
            `${product.name} has only ${stock} item(s) available.`
        });
      }

      // TEST: Every product costs ₹1.
      // LIVE: Use the actual Supabase product price.
      const price = testPricing ? 1 : actualPrice;

      trustedItems.push({
        id: Number(product.id),
        name: product.name,
        price,
        qty
      });

      subtotal += price * qty;
    }

    subtotal = Number(subtotal.toFixed(2));

    // ==========================================
    // 7. DELIVERY CHARGE
    // ==========================================

    // TEST: Free delivery.
    // LIVE: Tamil Nadu ₹75; other states ₹100.
    const deliveryCharge = testPricing
      ? 0
      : getDeliveryCharge(customer.state);

    const finalAmount = Number(
      (subtotal + deliveryCharge).toFixed(2)
    );

    if (finalAmount <= 0) {
      throw new Error("Invalid payment amount.");
    }

    // ==========================================
    // 8. CREATE RAZORPAY ORDER
    // ==========================================

    const order = await razorpay.orders.create({
      amount: Math.round(finalAmount * 100),
      currency: "INR",
      receipt: "MTB_" + Date.now(),

      notes: {
        customer_name: String(customer.name).slice(0, 200),
        customer_phone: String(customer.phone).slice(0, 200),
        test_pricing: String(testPricing)
      }
    });

    // ==========================================
    // 9. SAVE PENDING ORDER IN SUPABASE
    // ==========================================

    const pendingOrder = {
      razorpay_order_id: order.id,
      customer,
      items: trustedItems,
      subtotal,
      delivery_charge: deliveryCharge,
      final_amount: finalAmount,
      status: "pending"
    };

    const saveResponse = await fetch(
      `${supabaseUrl}/rest/v1/pending_orders`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Prefer: "return=minimal"
        },
        body: JSON.stringify(pendingOrder)
      }
    );

    if (!saveResponse.ok) {
      const saveError = await saveResponse.text();

      console.error(
        "Pending order save failed:",
        saveError
      );

      throw new Error(
        "Could not save order details. Please try again."
      );
    }

    // ==========================================
    // 10. RETURN CHECKOUT DETAILS
    // ==========================================

    return response(200, {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      subtotal,
      deliveryCharge,
      finalAmount,
      testPricing
    });

  } catch (error) {
    console.error("Create order error:", error);

    return response(500, {
      error:
        error.message ||
        "Could not create payment order."
    });
  }
};

// ==========================================
// LIVE DELIVERY CHARGE
// ==========================================

function getDeliveryCharge(state) {
  const normalizedState = String(state || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

  if (
    normalizedState === "tamilnadu" ||
    normalizedState === "tn"
  ) {
    return 75;
  }

  if (!normalizedState) {
    return 0;
  }

  return 100;
}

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