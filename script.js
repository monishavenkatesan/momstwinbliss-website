// =====================================================
// SUPABASE CONFIGURATION
// =====================================================

const SUPABASE_URL =
  "https://jwqnepzmmnpfmyqiqifw.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_FKzvz_0GP4Up3ZGLj2x4dg_p0GLDCcF";

const supabaseClient =
  window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

// Storefront product data
let STORE_PRODUCTS = [...PRODUCTS];

// Cart
let cart = JSON.parse(
  localStorage.getItem("mtb_cart") || "[]"
);

let selectedCategory = "All";


// =====================================================
// LOAD LATEST PRODUCTS FROM SUPABASE
// =====================================================

async function loadStoreProducts() {

  try {

    const { data, error } =
      await supabaseClient
        .from("products")
        .select("*")
        .order("id", { ascending: true });

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error("No product data received.");
    }

    // Match database records with local product details
    STORE_PRODUCTS = data.map(dbProduct => {

      const localProduct = PRODUCTS.find(
        p => String(p.id) === String(dbProduct.id)
      );

      return {

        ...localProduct,

        ...dbProduct,

        id: Number(dbProduct.id),

        price: Number(dbProduct.price),

        oldPrice: Number(
          dbProduct.old_price ??
          localProduct?.oldPrice ??
          0
        ),

        stock: Number(dbProduct.stock ?? 0),

        active: dbProduct.active === true,

        image:
          dbProduct.image ||
          localProduct?.image ||
          "",

        description:
          dbProduct.description ||
          localProduct?.description ||
          "",

        offer:
          dbProduct.offer ||
          localProduct?.offer ||
          ""

      };

    });

    console.log(
      "Supabase products loaded:",
      STORE_PRODUCTS
    );

    return true;

  } catch (error) {

    console.error(
      "Storefront product loading failed:",
      error
    );

    // Do not show stale products if Supabase fails.
    STORE_PRODUCTS = [];

    return false;

  }

}



// =====================================================
// PAGE START
// =====================================================

document.addEventListener(
  "DOMContentLoaded",
  async function () {

    const stateInput =
      document.querySelector(
        '[name="state"]'
      );

    if (stateInput) {

      stateInput.addEventListener(
        "input",
        function () {
          updateDeliveryCharge(
            this.value
          );
        }
      );

      stateInput.addEventListener(
        "change",
        function () {
          updateDeliveryCharge(
            this.value
          );
        }
      );
    }

    const year =
      document.getElementById("year");

    if (year) {
      year.textContent =
        new Date().getFullYear();
    }

    setupNavigation();

setupWhatsApp();

// Wait until Supabase product data is loaded
const productsLoaded = await loadStoreProducts();

if (productsLoaded) {

  renderCategories();

  renderProducts();

} else {

  const grid = document.getElementById("productGrid");

  if (grid) {
    grid.innerHTML = `
      <p>Unable to load products right now.
      Please refresh the page.</p>
    `;
  }

}

renderCart();

    const cartButton =
      document.getElementById(
        "cartButton"
      );

    if (cartButton) {
      cartButton.addEventListener(
        "click",
        openCart
      );
    }

    const closeCartButton =
      document.getElementById(
        "closeCart"
      );

    if (closeCartButton) {
      closeCartButton.addEventListener(
        "click",
        closeCart
      );
    }

    const overlay =
      document.getElementById(
        "overlay"
      );

    if (overlay) {
      overlay.addEventListener(
        "click",
        closeCart
      );
    }

    const checkoutButton =
      document.getElementById(
        "checkoutButton"
      );

    if (checkoutButton) {
      checkoutButton.addEventListener(
        "click",
        openCheckout
      );
    }

    const closeCheckoutButton =
      document.getElementById(
        "closeCheckout"
      );

    if (closeCheckoutButton) {
      closeCheckoutButton.addEventListener(
        "click",
        closeCheckout
      );
    }

    const checkoutForm =
      document.getElementById(
        "checkoutForm"
      );

    if (checkoutForm) {
      checkoutForm.addEventListener(
        "submit",
        handleCheckout
      );
    }

    const checkoutWhatsApp =
      document.getElementById(
        "checkoutWhatsApp"
      );

    if (checkoutWhatsApp) {
      checkoutWhatsApp.addEventListener(
        "click",
        sendCheckoutWhatsApp
      );
    }

    const cartWhatsApp =
      document.getElementById(
        "cartWhatsApp"
      );

    if (cartWhatsApp) {
      cartWhatsApp.addEventListener(
        "click",
        sendCartWhatsApp
      );
    }

    const successClose =
      document.getElementById(
        "successClose"
      );

    if (successClose) {
      successClose.addEventListener(
        "click",
        closeCheckout
      );
    }
  }
);


// =====================================================
// NAVIGATION
// =====================================================

function setupNavigation() {

  const button =
    document.querySelector(
      ".menu-toggle"
    );

  const nav =
    document.querySelector(
      ".nav"
    );

  if (!button || !nav) {
    return;
  }

  button.addEventListener(
    "click",
    function () {
      nav.classList.toggle(
        "open"
      );
    }
  );

  nav
    .querySelectorAll("a")
    .forEach(function (a) {

      a.addEventListener(
        "click",
        function () {
          nav.classList.remove(
            "open"
          );
        }
      );

    });
}


// =====================================================
// WHATSAPP
// =====================================================

function setupWhatsApp() {

  const url =
    whatsappUrl(
      "Hello! I would like to know more about Mom's Twin Bliss products."
    );

  const hero =
    document.getElementById(
      "heroWhatsApp"
    );

  const contact =
    document.getElementById(
      "contactWhatsApp"
    );

  if (hero) {
    hero.href = url;
  }

  if (contact) {
    contact.href = url;
  }
}


// =====================================================
// CATEGORIES
// =====================================================

function renderCategories() {

  const categories = [
    "All",
    ...new Set(
      STORE_PRODUCTS
        .filter(
          p => p.active
        )
        .map(
          p => p.category
        )
    )
  ];

  const el =
    document.getElementById(
      "categoryTabs"
    );

  if (!el) {
    return;
  }

  el.innerHTML =
    categories
      .map(
        c => `
          <button
            class="${
              c === selectedCategory
                ? "active"
                : ""
            }"
            data-category="${escapeHtml(c)}"
          >
            ${escapeHtml(c)}
          </button>
        `
      )
      .join("");

  el
    .querySelectorAll("button")
    .forEach(
      btn => {

        btn.addEventListener(
          "click",
          function () {

            selectedCategory =
              this.dataset.category;

            renderCategories();

            renderProducts();
          }
        );

      }
    );
}


// =====================================================
// PRODUCTS
// =====================================================

function renderProducts() {

  const grid =
    document.getElementById(
      "productGrid"
    );

  const empty =
    document.getElementById(
      "emptyProducts"
    );

  if (!grid) {
    return;
  }

  const products =
  STORE_PRODUCTS.filter(
      p =>
        p.active &&
        (
          selectedCategory === "All" ||
          p.category ===
            selectedCategory
        )
    );

  if (empty) {
    empty.hidden =
      products.length !== 0;
  }

  grid.innerHTML =
  products
    .map(
        p => {

          const soldOut =
            p.stock <= 0;

          return `
            <article
              class="product-card ${
                soldOut
                  ? "sold-out"
                  : ""
              }"
            >

              <div class="product-image-wrap">

                ${
                  p.offer
                    ? `
                      <span class="offer-badge">
                        ${escapeHtml(
                          p.offer
                        )}
                      </span>
                    `
                    : ""
                }

                <img
                  class="product-image"
                  src="${escapeHtml(
                    p.image
                  )}"
                  alt="${escapeHtml(
                    p.name
                  )}"
                >

                ${
                  soldOut
                    ? `
                      <div class="sold-label">
                        SOLD OUT
                      </div>
                    `
                    : ""
                }

              </div>

              <div class="product-info">

                <span class="product-category">
                  ${escapeHtml(
                    p.category
                  )}
                </span>

                <h3>
                  ${escapeHtml(
                    p.name
                  )}
                </h3>

                <p>
                  ${escapeHtml(
                    p.description
                  )}
                </p>

                <div class="price-row">

                  <strong>
                    ${money(p.price)}
                  </strong>

                  ${
                    p.oldPrice >
                    p.price
                      ? `
                        <del>
                          ${money(
                            p.oldPrice
                          )}
                        </del>
                      `
                      : ""
                  }

                </div>

                <div class="stock-row">

                  ${
                    soldOut
                      ? "Currently unavailable"
                      : p.stock <= 5
                      ? `Only ${p.stock} left`
                      : "In stock"
                  }

                </div>

                <button
                  class="btn btn-primary full"
                  ${
                    soldOut
                      ? "disabled"
                      : ""
                  }
                  onclick="addToCart(${p.id})"
                >
                  ${
                    soldOut
                      ? "Sold Out"
                      : "Add to Cart"
                  }
                </button>

              </div>

            </article>
          `;
        }
      )
      .join("");
}


// =====================================================
// ADD TO CART
// =====================================================

function addToCart(id) {

  const product =
  STORE_PRODUCTS.find(
      p => p.id === id
    );

  if (
    !product ||
    !product.active ||
    product.stock <= 0
  ) {
    return;
  }

  const item =
    cart.find(
      x => x.id === id
    );

  if (item) {

    if (
      item.qty <
      product.stock
    ) {
      item.qty++;
    } else {
      alert(
        "You cannot add more than the available stock."
      );

      return;
    }

  } else {

    cart.push({
      id: id,
      qty: 1
    });

  }

  saveCart();

  renderCart();

  openCart();
}


// =====================================================
// QUANTITY
// =====================================================

function changeQty(
  id,
  delta
) {

  const item =
    cart.find(
      x => x.id === id
    );

  const product =
  STORE_PRODUCTS.find(
      x => x.id === id
    );

  if (!item || !product) {
    return;
  }

  item.qty += delta;

  if (item.qty <= 0) {

    cart =
      cart.filter(
        x => x.id !== id
      );

  }

  if (
    item.qty >
    product.stock
  ) {
    item.qty =
      product.stock;
  }

  saveCart();

  renderCart();
}


// =====================================================
// REMOVE
// =====================================================

function removeItem(id) {

  cart =
    cart.filter(
      x => x.id !== id
    );

  saveCart();

  renderCart();
}


// =====================================================
// CART
// =====================================================

function renderCart() {

  const items =
    cart
      .map(
        item => {

          const p =
          STORE_PRODUCTS.find(
              x =>
                x.id === item.id
            );

          if (!p) {
            return null;
          }

          return {
            ...p,
            qty: Math.min(
              item.qty,
              p.stock
            )
          };
        }
      )
      .filter(Boolean);

  cart =
    items.map(
      x => ({
        id: x.id,
        qty: x.qty
      })
    );

  const el =
    document.getElementById(
      "cartItems"
    );

  const count =
    cart.reduce(
      (sum, item) =>
        sum + item.qty,
      0
    );

  const cartCount =
    document.getElementById(
      "cartCount"
    );

  if (cartCount) {
    cartCount.textContent =
      count;
  }

  if (!el) {
    return;
  }

  if (!items.length) {

    el.innerHTML = `
      <div class="empty-cart">
        <div>🛍</div>
        <h3>Your cart is empty</h3>
        <p>
          Add a product to get started.
        </p>
      </div>
    `;

  } else {

    el.innerHTML =
      items
        .map(
          p => `
            <div class="cart-item">

              <img
                src="${escapeHtml(
                  p.image
                )}"
                alt=""
              >

              <div class="cart-item-info">

                <strong>
                  ${escapeHtml(
                    p.name
                  )}
                </strong>

                <span>
                  ${money(p.price)}
                </span>

                <div class="qty-control">

                  <button
                    onclick="changeQty(${p.id}, -1)"
                  >
                    −
                  </button>

                  <span>
                    ${p.qty}
                  </span>

                  <button
                    onclick="changeQty(${p.id}, 1)"
                  >
                    +
                  </button>

                  <button
                    class="remove"
                    onclick="removeItem(${p.id})"
                  >
                    Remove
                  </button>

                </div>

              </div>

            </div>
          `
        )
        .join("");
  }

  const subtotal =
    document.getElementById(
      "cartSubtotal"
    );

  if (subtotal) {
    subtotal.textContent =
      money(cartTotal());
  }

  saveCart();
}


// =====================================================
// CART TOTAL
// =====================================================

function cartTotal() {

  return cart.reduce(
    (total, item) => {

      const p =
      STORE_PRODUCTS.find(
          x =>
            x.id === item.id
        );

      return (
        total +
        (
          p
            ? p.price *
              item.qty
            : 0
        )
      );

    },
    0
  );
}


// =====================================================
// OPEN CART
// =====================================================

function openCart() {

  const drawer =
    document.getElementById(
      "cartDrawer"
    );

  const overlay =
    document.getElementById(
      "overlay"
    );

  if (drawer) {
    drawer.classList.add(
      "open"
    );
  }

  if (overlay) {
    overlay.classList.add(
      "open"
    );
  }
}


// =====================================================
// CLOSE CART
// =====================================================

function closeCart() {

  const drawer =
    document.getElementById(
      "cartDrawer"
    );

  const overlay =
    document.getElementById(
      "overlay"
    );

  if (drawer) {
    drawer.classList.remove(
      "open"
    );
  }

  if (overlay) {
    overlay.classList.remove(
      "open"
    );
  }
}


// =====================================================
// OPEN CHECKOUT
// =====================================================

function openCheckout() {

  if (!cart.length) {

    alert(
      "Please add a product first."
    );

    return;
  }

  closeCart();

  const modal =
    document.getElementById(
      "checkoutModal"
    );

  if (modal) {
    modal.classList.add(
      "open"
    );
  }

  renderCheckoutSummary();
}


// =====================================================
// CLOSE CHECKOUT
// =====================================================

function closeCheckout() {

  const modal =
    document.getElementById(
      "checkoutModal"
    );

  if (modal) {
    modal.classList.remove(
      "open"
    );
  }

  const success =
    document.getElementById(
      "successStep"
    );

  const checkout =
    document.getElementById(
      "checkoutStep"
    );

  if (success) {
    success.hidden = true;
  }

  if (checkout) {
    checkout.hidden = false;
  }
}


// =====================================================
// CHECKOUT SUMMARY
// =====================================================

function renderCheckoutSummary() {

  const stateInput =
    document.querySelector(
      '[name="state"]'
    );

  const state =
    stateInput
      ? stateInput.value
      : "";

  updateDeliveryCharge(
    state
  );
}


// =====================================================
// CHECKOUT
// =====================================================

async function handleCheckout(
  event
) {

  event.preventDefault();

  const form =
    event.target;

  const data =
    Object.fromEntries(
      new FormData(
        form
      ).entries()
    );

  // -----------------------------------------------
  // VALIDATE
  // -----------------------------------------------

  if (
    !data.name ||
    !data.phone ||
    !data.address ||
    !data.city ||
    !data.state ||
    !data.pincode
  ) {

    alert(
      "Please enter all required delivery details."
    );

    return;
  }

  if (!cart.length) {

    alert(
      "Your cart is empty."
    );

    return;
  }

  // -----------------------------------------------
  // CALCULATE FOR DISPLAY
  // -----------------------------------------------

  const subtotal =
    cartTotal();

  const deliveryCharge =
    getDeliveryCharge(
      data.state
    );

  const finalAmount =
    subtotal +
    deliveryCharge;

  // -----------------------------------------------
  // WHATSAPP
  // -----------------------------------------------

  if (
    data.payMethod ===
    "whatsapp"
  ) {

    sendWhatsAppWithCustomer(
      data
    );

    return;
  }

  // -----------------------------------------------
  // ONLINE PAYMENT
  // -----------------------------------------------

  const payButton =
    document.getElementById(
      "payButton"
    );

  if (payButton) {

    payButton.disabled =
      true;

    payButton.textContent =
      "Creating secure payment...";
  }

  try {

    const response =
      await fetch(
        "/.netlify/functions/create-order",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json"
          },

          body:
            JSON.stringify({

              customer: data,

              items:
                cart.map(
                  item => {

                    const p =
                    STORE_PRODUCTS.find(
                        x =>
                          x.id ===
                          item.id
                      );

                    return {
                      id: p.id,
                      name: p.name,
                      qty: item.qty,
                      price: p.price
                    };
                  }
                )
            })
        }
      );

    const result =
      await response.json();

    if (!response.ok) {

      throw new Error(
        result.error ||
        "Unable to create payment."
      );
    }
// ---------------------------------------------
// SHOW TEST PRICING IN CHECKOUT SUMMARY
// ---------------------------------------------

if (result.testPricing === true) {

  const summary = document.getElementById(
    "checkoutSummary"
  );

  if (summary) {
    summary.innerHTML = `
      <strong>Test Order Summary</strong>
      <div>Product price: ₹1 × ${cart.reduce(
        (total, item) => total + item.qty, 0
      )}</div>
      <div>Delivery: Free</div>
      <hr>
      <strong>Total: ${money(result.finalAmount)}</strong>
      <p>Test Mode – No real payment will be collected.</p>
    `;
  }

  const deliveryElement = document.getElementById(
    "deliveryCharge"
  );

  const totalElement = document.getElementById(
    "checkoutTotal"
  );

  if (deliveryElement) {
    deliveryElement.textContent = "Free";
  }

  if (totalElement) {
    totalElement.textContent = money(result.finalAmount);
  }
}
    if (!result.keyId) {

      throw new Error(
        "Razorpay Key ID was not returned by the server."
      );
    }

    // ---------------------------------------------
    // LOAD RAZORPAY CHECKOUT
    // ---------------------------------------------

    await loadRazorpay();

    // ---------------------------------------------
    // RAZORPAY OPTIONS
    // ---------------------------------------------

    const options = {

      key:
        result.keyId,

      amount:
        result.amount,

      currency:
        result.currency,

      name:
        SHOP_CONFIG.businessName,

      description:
        "Mom's Twin Bliss Order",

      order_id:
        result.orderId,

      prefill: {
        name:
          data.name,

        email:
          data.email,

        contact:
          data.phone
      },

      notes: {
        address:
          data.address +
          ", " +
          data.city +
          ", " +
          data.state +
          " - " +
          data.pincode
      },

      theme: {
        color:
          "#E168A1"
      },

      handler: async function (payment) {
        await verifyPayment(payment, data);
      },

      modal: {
        ondismiss:
          function () {

            if (payButton) {

              payButton.disabled =
                false;

              payButton.textContent =
                "Continue to Secure Payment";
            }
          }
      }
    };

    const rzp =
      new Razorpay(
        options
      );

    rzp.open();

  } catch (error) {

    console.error(
      "Checkout error:",
      error
    );

    alert(
      error.message ||
      "Unable to start payment."
    );

    if (payButton) {

      payButton.disabled =
        false;

      payButton.textContent =
        "Continue to Secure Payment";
    }
  }
}


// =====================================================
// LOAD RAZORPAY
// =====================================================

function loadRazorpay() {

  return new Promise(
    function (
      resolve,
      reject
    ) {

      if (
        typeof Razorpay !==
        "undefined"
      ) {
        resolve();
        return;
      }

      const existing =
        document.querySelector(
          'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
        );

      if (existing) {

        existing.addEventListener(
          "load",
          resolve
        );

        existing.addEventListener(
          "error",
          function () {
            reject(
              new Error(
                "Razorpay Checkout could not be loaded."
              )
            );
          }
        );

        return;
      }

      const script =
        document.createElement(
          "script"
        );

      script.src =
        "https://checkout.razorpay.com/v1/checkout.js";

      script.onload =
        function () {
          resolve();
        };

      script.onerror =
        function () {
          reject(
            new Error(
              "Razorpay Checkout could not be loaded."
            )
          );
        };

      document.head.appendChild(
        script
      );
    }
  );
}


// =====================================================
// VERIFY PAYMENT
// =====================================================


async function verifyPayment(payment, customer) {
  const payButton = document.getElementById("payButton");

  try {
    if (payButton) {
      payButton.disabled = true;
      payButton.textContent = "Verifying payment...";
    }

    const response = await fetch(
      "/.netlify/functions/verify-payment",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...payment,
          customer
        })
      }
    );

    const result = await response.json();

    // Payment was not verified.
    if (result.verified !== true) {
      throw new Error(
        result.error || "Payment verification failed."
      );
    }

    // Payment was captured, but database finalization failed.
    // Do not allow the customer to pay for the same cart again.
    if (
      result.paymentCaptured === true &&
      (
        result.stockUpdated !== true ||
        result.orderSaved !== true
      )
    ) {
      console.error(
        "Payment captured but order finalization needs attention:",
        result
      );

      cart = [];
      saveCart();
      renderCart();

      await refreshStoreProducts();

      showPaymentResult(
        "Your payment was received successfully, but your order is still being processed. Please do not make another payment. Contact Mom's Twin Bliss and share your Payment ID: " +
        (result.paymentId || payment.razorpay_payment_id || "Not available")
      );

      return;
    }

    // Confirm that the database saved the order and stock update.
    if (
      result.stockUpdated !== true ||
      result.orderSaved !== true
    ) {
      throw new Error(
        result.error ||
        "We could not confirm that your order was saved."
      );
    }

    // Successful payment and database finalization.
    cart = [];
    saveCart();
    renderCart();

    await refreshStoreProducts();

    const orderReference = result.orderId
      ? "\nOrder reference: " + result.orderId
      : "";

    showPaymentResult(
      "Thank you, " +
      customer.name +
      "! Your payment of " +
      money(result.finalAmount) +
      " was received successfully. Your order has been placed." +
      orderReference +
      " We will contact you regarding delivery."
    );

  } catch (error) {
    console.error(
      "Payment verification error:",
      error
    );

    alert(
      "We could not confirm your order status. If money was deducted, please do not pay again. Contact Mom's Twin Bliss with your Razorpay Payment ID: " +
      (payment.razorpay_payment_id || "Not available") +
      "."
    );

  } finally {
    if (payButton) {
      payButton.disabled = false;
      payButton.textContent = "Continue to Secure Payment";
    }
  }
}



// =====================================================
// SHOW PAYMENT RESULT
// =====================================================

function showPaymentResult(message) {

  const checkoutStep = document.getElementById(
    "checkoutStep"
  );

  const successStep = document.getElementById(
    "successStep"
  );

  const successText = document.getElementById(
    "successText"
  );

  if (checkoutStep) {
    checkoutStep.hidden = true;
  }

  if (successStep) {
    successStep.hidden = false;
  }

  if (successText) {
    successText.textContent = message;
  }

}


// =====================================================
// REFRESH STORE PRODUCTS
// =====================================================

async function refreshStoreProducts() {

  const loaded = await loadStoreProducts();

  if (loaded) {

    renderCategories();

    renderProducts();

    renderCart();

    console.log(
      "Store products and stock refreshed."
    );

  } else {

    console.error(
      "Could not refresh product stock."
    );

  }

}

// =====================================================
// CHECKOUT WHATSAPP
// =====================================================

function sendCheckoutWhatsApp() {

  const form =
    document.getElementById(
      "checkoutForm"
    );

  if (!form) {
    return;
  }

  const data =
    Object.fromEntries(
      new FormData(
        form
      ).entries()
    );

  if (
    !data.name ||
    !data.phone ||
    !data.address ||
    !data.city ||
    !data.state ||
    !data.pincode
  ) {

    alert(
      "Please enter the required delivery details first."
    );

    return;
  }

  sendWhatsAppWithCustomer(
    data
  );
}


// =====================================================
// SEND CUSTOMER ORDER TO WHATSAPP
// =====================================================

function sendWhatsAppWithCustomer(
  customer
) {

  const message =
    buildOrderMessage(
      customer
    );

  window.open(
    whatsappUrl(message),
    "_blank"
  );
}


// =====================================================
// CART WHATSAPP
// =====================================================

function sendCartWhatsApp() {

  if (!cart.length) {

    alert(
      "Please add a product first."
    );

    return;
  }

  const message =
    buildOrderMessage(
      null
    );

  window.open(
    whatsappUrl(message),
    "_blank"
  );
}


// =====================================================
// WHATSAPP ORDER MESSAGE
// =====================================================

function buildOrderMessage(
  customer
) {

  const lines =
    cart.map(
      item => {

        const p =
        STORE_PRODUCTS.find(
            x =>
              x.id === item.id
          );

        return (
          `• ${p.name} x ${item.qty} = ` +
          `${money(
            p.price *
            item.qty
          )}`
        );
      }
    );

  let message =
    `Hello ${SHOP_CONFIG.businessName}!%0A%0A` +
    `I would like to place an order:%0A` +
    `${lines
      .map(
        x =>
          encodeURIComponent(x)
      )
      .join("%0A")}`;

  if (customer) {

    const deliveryCharge =
      getDeliveryCharge(
        customer.state
      );

    const subtotal =
      cartTotal();

    const finalAmount =
      subtotal +
      deliveryCharge;

    message +=
      `%0A%0ASubtotal: ${encodeURIComponent(
        money(subtotal)
      )}`;

    message +=
      `%0ADelivery: ${encodeURIComponent(
        money(deliveryCharge)
      )}`;

    message +=
      `%0ATotal: ${encodeURIComponent(
        money(finalAmount)
      )}`;

    message +=
      `%0A%0ACustomer: ${encodeURIComponent(
        customer.name
      )}`;

    message +=
      `%0APhone: ${encodeURIComponent(
        customer.phone
      )}`;

    message +=
      `%0AAddress: ${encodeURIComponent(
        customer.address +
        ", " +
        customer.city +
        ", " +
        customer.state +
        " - " +
        customer.pincode
      )}`;

    if (customer.note) {

      message +=
        `%0ANote: ${encodeURIComponent(
          customer.note
        )}`;
    }

  } else {

    message +=
      `%0A%0ASubtotal: ${encodeURIComponent(
        money(cartTotal())
      )}`;

    message +=
      `%0ADelivery: Delivery charge will be confirmed`;

  }

  return message;
}


// =====================================================
// WHATSAPP URL
// =====================================================

function whatsappUrl(
  message
) {

  return (
    `https://wa.me/` +
    `${SHOP_CONFIG.whatsappNumber}` +
    `?text=${message}`
  );
}


// =====================================================
// MONEY
// =====================================================

function money(value) {

  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency:
        SHOP_CONFIG.currency,
      maximumFractionDigits: 0
    }
  ).format(
    Number(value) || 0
  );
}


// =====================================================
// SAVE CART
// =====================================================

function saveCart() {

  localStorage.setItem(
    "mtb_cart",
    JSON.stringify(cart)
  );
}


// =====================================================
// ESCAPE HTML
// =====================================================

function escapeHtml(
  value
) {

  return String(
    value
  ).replace(
    /[&<>"']/g,
    function (m) {

      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      }[m];

    }
  );
}


// =====================================================
// DELIVERY CHARGE
// =====================================================
//test mode
// function getDeliveryCharge(
//   state
// ) {

//   const normalizedState =
//     String(state || "")
//       .trim()
//       .toLowerCase()
//       .replace(
//         /\s+/g,
//         ""
//       );

//   if (!normalizedState) {
//     return 0;
//   }

//   // Tamil Nadu
//   if (
//     normalizedState ===
//       "tamilnadu" ||
//     normalizedState ===
//       "tn"
//   ) {
//     //return 75;
//     return 0;
//   }

//   // All other states
//   return 100;
// }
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

  return 100;
}

// =====================================================
// UPDATE DELIVERY + TOTAL
// =====================================================

function updateDeliveryCharge(
  state
) {

  const deliveryCharge =
    getDeliveryCharge(
      state
    );

  const subtotal =
    cartTotal();

  const grandTotal =
    subtotal +
    deliveryCharge;

  const deliveryElement =
    document.getElementById(
      "deliveryCharge"
    );

  const totalElement =
    document.getElementById(
      "checkoutTotal"
    );

  if (deliveryElement) {

    deliveryElement.textContent =
      deliveryCharge > 0
        ? money(
            deliveryCharge
          )
        : "Enter your state to calculate delivery.";
  }

  if (totalElement) {

    totalElement.textContent =
      money(
        grandTotal
      );
  }

  // -----------------------------------------------
  // UPDATE COMPLETE CHECKOUT SUMMARY
  // -----------------------------------------------

  const summary =
    document.getElementById(
      "checkoutSummary"
    );

  if (!summary) {
    return deliveryCharge;
  }

  const items =
    cart.map(
      item => {

        const p =
        STORE_PRODUCTS.find(
            x =>
              x.id ===
              item.id
          );

        if (!p) {
          return "";
        }

        return `
          <div>
            ${escapeHtml(
              p.name
            )}
            × ${item.qty}
            —
            ${money(
              p.price *
              item.qty
            )}
          </div>
        `;
      }
    )
    .join("");

  summary.innerHTML = `

    <strong>
      Order summary
    </strong>

    <div>
      ${items}
    </div>

    <hr>

    <div>
      <strong>
        Subtotal:
      </strong>
      ${money(subtotal)}
    </div>

    <div>
      <strong>
        Delivery:
      </strong>

      ${
        deliveryCharge > 0
          ? money(
              deliveryCharge
            )
          : "Enter your state"
      }
    </div>

    <hr>

    <strong>
      Total:
      ${money(grandTotal)}
    </strong>

  `;

  return deliveryCharge;
}