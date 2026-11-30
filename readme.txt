MOM'S TWIN BLISS - ONLINE SHOP
==============================

This version is designed for:
- Customers shopping WITHOUT LOGIN
- Product selection and quantities
- Cart
- Delivery address
- Online payment through Razorpay
- WhatsApp ordering as an alternative
- Easy product/price/offer/stock changes
- Free static hosting on Netlify

IMPORTANT:
Online payment needs a Razorpay merchant account. Razorpay charges its own
payment processing fees; hosting can still be on Netlify's free plan.

EASY PRODUCT CHANGES
--------------------
Open products.js.

For every product change:
name: "Your Product Name"
price: 499
oldPrice: 599
offer: "SAVE 100"
stock: 15
active: true
image: "assets/products/your-image.jpg"
description: "Your description"

To hide a product:
active: false

To mark it sold out:
stock: 0

To add another product:
copy one product object and give it a new id.

PAYMENT SETUP
-------------
1. Create/activate a Razorpay merchant account.
2. Get the Razorpay Key ID and Key Secret.
3. Put ONLY the Key ID in config.js:
   razorpayKeyId: "rzp_live_xxxxx"
4. On Netlify, add environment variables:
   RAZORPAY_KEY_ID = your Key ID
   RAZORPAY_KEY_SECRET = your Key Secret
5. NEVER put the Key Secret in config.js or any browser file.

WHATSAPP SETUP
--------------
In config.js replace:
whatsappNumber: "919999999999"

Use your full WhatsApp number with country code, without + or spaces.

EXAMPLE:
India +91 98765 43210 becomes:
919876543210

PRODUCT IMAGES
--------------
Create:
assets/products/

Put product images there and update products.js, for example:
image: "assets/products/face-wash.jpg"

STOCK NOTE
----------
The visible stock/availability controls are easy to change in products.js.
For a small business this is convenient. If multiple customers can purchase
the same last item at the same time, true real-time stock control requires a
database/backend. The included payment functions are ready for that next step.

FREE HOSTING
------------
Netlify is the recommended host for this version because the included
payment functions run as Netlify Functions.

The customer does NOT need a Netlify account.

The customer does NOT need a website login.

You, as the shop owner, only need your own Netlify account to publish/manage
the website.

DOMAIN
------
You can first use the free Netlify URL.
Later you can connect your own domain such as:
www.momstwinbliss.com

No redesign is needed when adding the domain.
