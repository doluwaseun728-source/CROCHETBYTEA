const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || "2026"; // Change to your client's preferred PIN

const DATA_DIR = path.join(__dirname, "data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const PRODUCTS_FILE = path.join(DATA_DIR, "products.json");

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Serves index.html, collection.html, admin.html & images

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(ORDERS_FILE)) fs.writeFileSync(ORDERS_FILE, JSON.stringify([], null, 2));
if (!fs.existsSync(PRODUCTS_FILE)) fs.writeFileSync(PRODUCTS_FILE, JSON.stringify([], null, 2));

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8"));
const writeJson = (filePath, data) => fs.writeFileSync(filePath, JSON.stringify(data, null, 2));

// Simple Admin PIN Middleware
function requireAdmin(req, res, next) {
  const pin = req.headers["x-admin-pin"];
  if (pin !== ADMIN_PIN) {
    return res.status(401).json({ error: "Invalid Admin PIN" });
  }
  next();
}

// Verify PIN endpoint
app.post("/api/admin/login", (req, res) => {
  const { pin } = req.body;
  if (pin === ADMIN_PIN) {
    return res.json({ success: true });
  }
  res.status(401).json({ error: "Incorrect PIN" });
});

// Public: Get all products
app.get("/api/products", (req, res) => {
  const products = readJson(PRODUCTS_FILE);
  res.json({ count: products.length, products });
});

// Admin: Add a product
app.post("/api/products", requireAdmin, (req, res) => {
  const { name, price, category, badge, image, colors, sizes } = req.body;
  if (!name || !price) {
    return res.status(400).json({ error: "Product name and price are required." });
  }

  const products = readJson(PRODUCTS_FILE);
  const newProduct = {
    id: Date.now(),
    name,
    price,
    category: category || "Tops & Sets",
    badge: badge || "Handcrafted",
    image: image || "item1.jpg",
    colors: Array.isArray(colors) ? colors : [],
    sizes: Array.isArray(sizes) && sizes.length ? sizes : ["Standard"]
  };

  products.push(newProduct);
  writeJson(PRODUCTS_FILE, products);
  res.status(201).json({ message: "Product added", product: newProduct });
});

// Admin: Update a product (e.g., price or name)
app.put("/api/products/:id", requireAdmin, (req, res) => {
  const products = readJson(PRODUCTS_FILE);
  const idx = products.findIndex((p) => String(p.id) === String(req.params.id));
  if (idx === -1) return res.status(404).json({ error: "Product not found." });

  products[idx] = { ...products[idx], ...req.body };
  writeJson(PRODUCTS_FILE, products);
  res.json({ message: "Product updated", product: products[idx] });
});

// Admin: Delete a product
app.delete("/api/products/:id", requireAdmin, (req, res) => {
  const products = readJson(PRODUCTS_FILE);
  const filtered = products.filter((p) => String(p.id) !== String(req.params.id));
  writeJson(PRODUCTS_FILE, filtered);
  res.json({ message: "Product deleted" });
});

// Public: Log an order when a customer clicks "Order on WhatsApp"
app.post("/api/orders", (req, res) => {
  const { productId, productName, price, color, size } = req.body;
  if (!productName) return res.status(400).json({ error: "productName is required." });

  const orders = readJson(ORDERS_FILE);
  const newOrder = {
    orderId: `CBT-${Date.now().toString().slice(-6)}`,
    productId: productId || null,
    productName,
    price: price || "",
    color: color || null,
    size: size || "Default",
    status: "Pending",
    createdAt: new Date().toISOString()
  };

  orders.unshift(newOrder);
  writeJson(ORDERS_FILE, orders);
  res.status(201).json({ message: "Order logged", order: newOrder });
});

// Admin: View all logged orders
app.get("/api/orders", requireAdmin, (req, res) => {
  const orders = readJson(ORDERS_FILE);
  res.json({ count: orders.length, orders });
});

// Admin: Update order status
app.patch("/api/orders/:orderId", requireAdmin, (req, res) => {
  const { status } = req.body;
  const orders = readJson(ORDERS_FILE);
  const idx = orders.findIndex((o) => o.orderId === req.params.orderId);
  if (idx === -1) return res.status(404).json({ error: "Order not found." });

  orders[idx].status = status || orders[idx].status;
  writeJson(ORDERS_FILE, orders);
  res.json({ message: "Order updated", order: orders[idx] });
});

// Admin: Delete an order
app.delete("/api/orders/:orderId", requireAdmin, (req, res) => {
  const orders = readJson(ORDERS_FILE);
  const filtered = orders.filter((o) => o.orderId !== req.params.orderId);
  writeJson(ORDERS_FILE, filtered);
  res.json({ message: "Order removed" });
});

if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`CROCHETBYTEA backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});


