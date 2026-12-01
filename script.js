let products = [];

const productGrid = document.querySelector("#product-grid");
const searchInput = document.querySelector("#search-input");
const sortSelect = document.querySelector("#sort-select");
const categoryList = document.querySelector("#category-list");
const minPriceInput = document.querySelector("#min-price");
const maxPriceInput = document.querySelector("#max-price");
const inStockFilter = document.querySelector("#in-stock-filter");
const newFilter = document.querySelector("#new-filter");
const resultsCount = document.querySelector("#results-count");
const clearFilterButton = document.querySelector("#clear-filter");
const emptyState = document.querySelector("#empty-state");
const cartDrawer = document.querySelector("#cart-drawer");
const cartOverlay = document.querySelector("#cart-overlay");
const cartItemsContainer = document.querySelector("#cart-items");
const cartEmpty = document.querySelector("#cart-empty");
const cartFooter = document.querySelector("#cart-footer");
const cartCount = document.querySelector("#cart-count");
const drawerCount = document.querySelector("#drawer-count");
const cartSubtotal = document.querySelector("#cart-subtotal");
const cartShipping = document.querySelector("#cart-shipping");
const cartTotal = document.querySelector("#cart-total");
const toast = document.querySelector("#toast");
const productDialog = document.querySelector("#product-dialog");
const productDetailContent = document.querySelector("#product-detail-content");
const checkoutDialog = document.querySelector("#checkout-dialog");
const checkoutForm = document.querySelector("#checkout-form");
const authOpenButton = document.querySelector("#auth-open");
const sessionActions = document.querySelector("#session-actions");
const sessionName = document.querySelector("#session-name");
const ordersDialog = document.querySelector("#orders-dialog");
const ordersList = document.querySelector("#orders-list");
const ordersNotice = document.querySelector("#orders-notice");

const currency = new Intl.NumberFormat("es", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

let activeCategory = "Todos";
let cart = [];
const catalogError = document.querySelector("#catalog-error");
let currentUser = null;
let toastTimeout;

function loadCart() {
  try {
    const savedCart = JSON.parse(localStorage.getItem("ritmo-cart") || "[]");
    if (!Array.isArray(savedCart)) return [];

    const restoredCart = [];
    savedCart.forEach((item) => {
      const product = products.find((entry) => entry.id === item?.id);
      if (
        !product ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        !product.variants.includes(item.variant)
      ) {
        return;
      }

      const inCart = restoredCart
        .filter((entry) => entry.id === product.id)
        .reduce((total, entry) => total + entry.quantity, 0);
      const quantity = Math.min(item.quantity, product.stock - inCart);
      if (quantity > 0) restoredCart.push({ id: item.id, variant: item.variant, quantity });
    });
    return restoredCart;
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem("ritmo-cart", JSON.stringify(cart));
}

function isValidProduct(product) {
  return (
    product &&
    typeof product.id === "string" &&
    typeof product.name === "string" &&
    typeof product.category === "string" &&
    Number.isFinite(product.price) &&
    product.price >= 0 &&
    (product.originalPrice === null ||
      (Number.isFinite(product.originalPrice) && product.originalPrice > product.price)) &&
    typeof product.tag === "string" &&
    typeof product.image === "string" &&
    typeof product.alt === "string" &&
    typeof product.description === "string" &&
    Array.isArray(product.specs) &&
    product.specs.every((spec) => typeof spec === "string") &&
    Array.isArray(product.variants) &&
    product.variants.length > 0 &&
    product.variants.every((variant) => typeof variant === "string") &&
    Number.isInteger(product.stock) &&
    product.stock >= 0 &&
    typeof product.isNew === "boolean"
  );
}

async function initializeStore() {
  try {
    const response = await fetch("./db.json");
    if (!response.ok) {
      throw new Error(`El servidor respondió con el estado ${response.status}.`);
    }

    const catalog = await response.json();
    const productIds = new Set();
    if (
      !Array.isArray(catalog) ||
      catalog.length === 0 ||
      !catalog.every((product) => {
        if (!isValidProduct(product) || productIds.has(product.id)) return false;
        productIds.add(product.id);
        return true;
      })
    ) {
      throw new Error("db.json no contiene un catálogo válido o tiene identificadores duplicados.");
    }

    products = catalog;
    cart = loadCart();
    renderProducts();
    renderCart();
    if (sessionStorage.getItem("ritmo-pending-checkout") === "1" && currentUser) {
      sessionStorage.removeItem("ritmo-pending-checkout");
      openCheckout();
    } else if (sessionStorage.getItem("ritmo-pending-orders") === "1" && currentUser) {
      sessionStorage.removeItem("ritmo-pending-orders");
      openOrders();
    }
  } catch (error) {
    console.error("No se pudo iniciar la tienda:", error);
    const details = error instanceof Error ? error.message : "Error desconocido.";
    catalogError.textContent = `No se pudo cargar el catálogo. ${details} Abre index.html con Live Server y verifica que db.json esté en la misma carpeta.`;
    catalogError.hidden = false;
  }
}

function getVisibleProducts() {
  const searchTerm = searchInput.value.trim().toLocaleLowerCase();
  const minPrice = minPriceInput.value === "" ? 0 : Number(minPriceInput.value);
  const maxPrice = maxPriceInput.value === "" ? Infinity : Number(maxPriceInput.value);
  const visibleProducts = products.filter((product) => {
    const matchesCategory = activeCategory === "Todos" || product.category === activeCategory;
    const matchesSearch = `${product.name} ${product.category}`.toLocaleLowerCase().includes(searchTerm);
    const matchesPrice = product.price >= minPrice && product.price <= maxPrice;
    const matchesStock = !inStockFilter.checked || product.stock > 0;
    const matchesNew = !newFilter.checked || product.isNew;
    return matchesCategory && matchesSearch && matchesPrice && matchesStock && matchesNew;
  });

  switch (sortSelect.value) {
    case "price-asc":
      return visibleProducts.sort((a, b) => a.price - b.price);
    case "price-desc":
      return visibleProducts.sort((a, b) => b.price - a.price);
    case "name":
      return visibleProducts.sort((a, b) => a.name.localeCompare(b.name, "es"));
    default:
      return visibleProducts;
  }
}

function renderProducts() {
  const visibleProducts = getVisibleProducts();
  productGrid.innerHTML = visibleProducts
    .map(
      (product) => `
        <article class="product-card">
          <div class="product-visual">
            <img src="${product.image}" alt="${product.alt}" loading="lazy" />
            ${product.tag ? `<span class="product-tag">${product.tag}</span>` : ""}
            ${product.stock === 0 ? '<span class="stock-tag">Agotado</span>' : ""}
          </div>
          <div class="product-info">
            <p class="product-category">${product.category}</p>
            <button class="product-title" type="button" data-details="${product.id}">${product.name}</button>
            <p class="stock-status ${product.stock > 0 && product.stock < 4 ? "low-stock" : ""}">${product.stock === 0 ? "Sin existencias" : product.stock < 4 ? `Solo quedan ${product.stock}` : "Disponible"}</p>
            <div class="product-bottom">
              <span class="product-prices">
                <span class="product-price">${currency.format(product.price)}</span>
                ${product.originalPrice ? `<del>${currency.format(product.originalPrice)}</del>` : ""}
              </span>
              <button class="add-to-cart" type="button" data-add="${product.id}" aria-label="Añadir ${product.name} al carrito" ${product.stock === 0 ? "disabled" : ""}>+</button>
            </div>
          </div>
        </article>
      `,
    )
    .join("");

  resultsCount.textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? "producto" : "productos"}`;
  emptyState.hidden = visibleProducts.length > 0;
  productGrid.hidden = visibleProducts.length === 0;
  clearFilterButton.hidden =
    activeCategory === "Todos" &&
    searchInput.value.trim() === "" &&
    minPriceInput.value === "" &&
    maxPriceInput.value === "" &&
    !inStockFilter.checked &&
    !newFilter.checked;
}

function getTotals() {
  const subtotal = cart.reduce((total, item) => {
    const product = products.find((entry) => entry.id === item.id);
    return total + (product ? product.price * item.quantity : 0);
  }, 0);
  const shipping = subtotal === 0 || subtotal > 150 ? 0 : 12;
  return { subtotal, shipping, total: subtotal + shipping };
}

function getProductCartQuantity(productId) {
  return cart
    .filter((item) => item.id === productId)
    .reduce((total, item) => total + item.quantity, 0);
}

function renderCart() {
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  cartCount.textContent = itemCount;
  drawerCount.textContent = `(${itemCount})`;

  cartItemsContainer.innerHTML = cart
    .map((item) => {
      const product = products.find((entry) => entry.id === item.id);
      if (!product) return "";

      return `
        <article class="cart-item">
          <img src="${product.image}" alt="" />
          <div class="cart-item-info">
            <p>${product.category}</p>
            <h3>${product.name}</h3>
            <p class="cart-variant">${item.variant}</p>
            <strong>${currency.format(product.price)}</strong>
            <div class="quantity-control" aria-label="Cantidad de ${product.name}, ${item.variant}">
              <button type="button" data-quantity="${product.id}" data-variant="${item.variant}" data-change="-1" aria-label="Quitar una unidad">−</button>
              <span>${item.quantity}</span>
              <button type="button" data-quantity="${product.id}" data-variant="${item.variant}" data-change="1" aria-label="Añadir una unidad" ${getProductCartQuantity(product.id) >= product.stock ? "disabled" : ""}>+</button>
            </div>
          </div>
          <button class="remove-item" type="button" data-remove="${product.id}" data-variant="${item.variant}" aria-label="Eliminar ${product.name}, ${item.variant}">×</button>
        </article>
      `;
    })
    .join("");

  const totals = getTotals();
  cartSubtotal.textContent = currency.format(totals.subtotal);
  cartShipping.textContent = totals.shipping === 0 ? "Gratis" : currency.format(totals.shipping);
  cartTotal.textContent = currency.format(totals.total);
  cartEmpty.hidden = itemCount > 0;
  cartItemsContainer.hidden = itemCount === 0;
  cartFooter.hidden = itemCount === 0;
  saveCart();
}

function loadOrders() {
  const savedOrders = JSON.parse(localStorage.getItem("ritmo-orders") || "[]");
  if (!Array.isArray(savedOrders)) {
    throw new Error("El historial de compras guardado no es válido.");
  }
  return savedOrders;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function saveOrder(order) {
  const orders = loadOrders();
  orders.push(order);
  localStorage.setItem("ritmo-orders", JSON.stringify(orders));
}

function renderSession() {
  const isSignedIn = Boolean(currentUser);
  document.body.classList.toggle("is-signed-in", isSignedIn);
  authOpenButton.hidden = isSignedIn;
  sessionActions.hidden = !isSignedIn;
  if (!isSignedIn) return;

  sessionName.textContent = `${currentUser.name} · ${currentUser.role === "admin" ? "Admin" : "Usuario"}`;
  document.querySelector("#orders-open").textContent =
    currentUser.role === "admin" ? "Ver pedidos" : "Mis compras";
}

function restoreDemoSession() {
  currentUser = RitmoAuth.getCurrentUser();
  renderSession();
}

function renderOrders() {
  const orders = loadOrders();
  const visibleOrders =
    currentUser.role === "admin"
      ? orders
      : orders.filter((order) => order.userId === currentUser.id);

  ordersList.innerHTML = visibleOrders.length
    ? visibleOrders
        .slice()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map((order) => {
          const itemList = order.items
            .map(
              (item) =>
                `<li>${escapeHtml(item.name)} · ${escapeHtml(item.variant)} × ${Number(item.quantity)}</li>`,
            )
            .join("");
          const orderDate = new Date(order.createdAt);
          const customer = order.customer;

          return `
            <article class="order-card">
              <div class="order-card-heading">
                <div>
                  <h3>${escapeHtml(order.id)}</h3>
                  <time datetime="${escapeHtml(order.createdAt)}">${escapeHtml(orderDate.toLocaleString("es-MX"))}</time>
                </div>
                <span>Pedido de prueba</span>
              </div>
              <p><strong>Cuenta:</strong> ${escapeHtml(order.userName)} · ${escapeHtml(order.userEmail)}</p>
              <p><strong>Cliente:</strong> ${escapeHtml(customer.name)} · ${escapeHtml(customer.email)}</p>
              <p><strong>Entrega:</strong> ${escapeHtml(customer.address)}, ${escapeHtml(customer.city)} ${escapeHtml(customer.postal)}</p>
              <p><strong>Pago:</strong> ${escapeHtml(order.payment)}</p>
              <ul>${itemList}</ul>
              <div class="order-total"><span>Total</span><strong>${currency.format(Number(order.total))}</strong></div>
            </article>
          `;
        })
        .join("")
    : '<p class="orders-empty">Todavía no hay compras para mostrar.</p>';
}

function openOrders() {
  if (!currentUser) {
    sessionStorage.setItem("ritmo-pending-orders", "1");
    window.location.href = "login.html";
    return;
  }

  const isAdmin = currentUser.role === "admin";
  document.querySelector("#orders-title").textContent = isAdmin ? "Compras de usuarios" : "Mis compras";
  document.querySelector("#orders-eyebrow").textContent = isAdmin
    ? "Vista de administración"
    : "Historial de compras";
  ordersNotice.textContent = isAdmin
    ? "Puedes consultar los pedidos de todas las cuentas de demostración guardados en este navegador."
    : "Aquí puedes consultar los pedidos asociados a tu cuenta y guardados en este navegador.";

  try {
    renderOrders();
    ordersDialog.showModal();
  } catch (error) {
    console.error("No se pudo leer el historial de compras:", error);
    ordersList.textContent = "No se pudo cargar el historial guardado en este navegador.";
    ordersDialog.showModal();
  }
}

function openProductDetails(productId) {
  const product = products.find((entry) => entry.id === productId);
  if (!product) return;

  productDetailContent.innerHTML = `
    <div class="product-detail">
      <img class="product-detail-image" src="${product.image}" alt="${product.alt}" />
      <div class="product-detail-copy">
        <p class="eyebrow">${product.category}${product.isNew ? " · Novedad" : ""}</p>
        <h2 id="product-dialog-title">${product.name}</h2>
        <div class="detail-prices">
          <strong>${currency.format(product.price)}</strong>
          ${product.originalPrice ? `<del>${currency.format(product.originalPrice)}</del><span>Oferta</span>` : ""}
        </div>
        <p>${product.description}</p>
        <p class="detail-stock ${product.stock > 0 && product.stock < 4 ? "low-stock" : ""}">${product.stock === 0 ? "Agotado por el momento" : `${product.stock} unidades disponibles`}</p>
        <label class="variant-select">Variante
          <select id="product-variant">
            ${product.variants.map((variant) => `<option value="${variant}">${variant}</option>`).join("")}
          </select>
        </label>
        <h3>Especificaciones</h3>
        <ul class="spec-list">${product.specs.map((spec) => `<li>${spec}</li>`).join("")}</ul>
        <button class="button button-dark detail-add" type="button" data-add-detail="${product.id}" ${product.stock === 0 ? "disabled" : ""}>
          ${product.stock === 0 ? "Agotado" : "Añadir al carrito"}
        </button>
      </div>
    </div>
  `;
  productDialog.showModal();
}

function openCheckout() {
  if (cart.length === 0) return;
  if (!currentUser) {
    sessionStorage.setItem("ritmo-pending-checkout", "1");
    window.location.href = "login.html";
    return;
  }

  const totals = getTotals();
  checkoutForm.elements.namedItem("name").value = currentUser.name;
  checkoutForm.elements.namedItem("email").value = currentUser.email;
  document.querySelector("#checkout-summary").innerHTML = cart
    .map((item) => {
      const product = products.find((entry) => entry.id === item.id);
      return `<p><span>${product.name} · ${item.variant} × ${item.quantity}</span><strong>${currency.format(product.price * item.quantity)}</strong></p>`;
    })
    .join("");
  document.querySelector("#checkout-subtotal").textContent = currency.format(totals.subtotal);
  document.querySelector("#checkout-shipping").textContent =
    totals.shipping === 0 ? "Gratis" : currency.format(totals.shipping);
  document.querySelector("#checkout-total").textContent = currency.format(totals.total);
  checkoutDialog.showModal();
}

function showToast(message) {
  window.clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function setCartOpen(isOpen) {
  cartDrawer.classList.toggle("is-open", isOpen);
  cartDrawer.setAttribute("aria-hidden", String(!isOpen));
  cartDrawer.inert = !isOpen;
  document.body.classList.toggle("cart-open", isOpen);

  if (isOpen) {
    cartOverlay.hidden = false;
    requestAnimationFrame(() => cartOverlay.classList.add("is-visible"));
    document.querySelector("#cart-close").focus();
  } else {
    cartOverlay.classList.remove("is-visible");
    window.setTimeout(() => {
      if (!cartDrawer.classList.contains("is-open")) cartOverlay.hidden = true;
    }, 220);
    document.querySelector("#cart-open").focus();
  }
}

categoryList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;

  activeCategory = button.dataset.category;
  categoryList.querySelectorAll(".category-card").forEach((categoryButton) => {
    categoryButton.classList.toggle("is-active", categoryButton === button);
  });
  renderProducts();
});

searchInput.addEventListener("input", renderProducts);
sortSelect.addEventListener("change", renderProducts);
minPriceInput.addEventListener("input", renderProducts);
maxPriceInput.addEventListener("input", renderProducts);
inStockFilter.addEventListener("change", renderProducts);
newFilter.addEventListener("change", renderProducts);

clearFilterButton.addEventListener("click", () => {
  activeCategory = "Todos";
  searchInput.value = "";
  minPriceInput.value = "";
  maxPriceInput.value = "";
  inStockFilter.checked = false;
  newFilter.checked = false;
  categoryList.querySelectorAll(".category-card").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.category === "Todos");
  });
  renderProducts();
});

productGrid.addEventListener("click", (event) => {
  const detailsButton = event.target.closest("[data-details]");
  const button = event.target.closest("[data-add]");
  if (detailsButton) {
    openProductDetails(detailsButton.dataset.details);
    return;
  }
  if (!button) return;

  const product = products.find((item) => item.id === button.dataset.add);
  if (!product) return;
  if (getProductCartQuantity(product.id) >= product.stock) {
    showToast(`No hay más unidades disponibles de ${product.name}`);
    return;
  }

  const variant = product.variants[0];
  const existingItem = cart.find((item) => item.id === product.id && item.variant === variant);
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({ id: product.id, variant, quantity: 1 });
  }

  renderCart();
  showToast(`${product.name} añadido al carrito`);
});

cartItemsContainer.addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove]");

  if (quantityButton) {
    const item = cart.find(
      (entry) =>
        entry.id === quantityButton.dataset.quantity && entry.variant === quantityButton.dataset.variant,
    );
    if (!item) return;

    const nextQuantity = item.quantity + Number(quantityButton.dataset.change);
    if (nextQuantity > item.quantity && getProductCartQuantity(item.id) >= products.find((entry) => entry.id === item.id).stock) {
      showToast("No hay más unidades disponibles.");
      return;
    }
    item.quantity = nextQuantity;
    cart = cart.filter((entry) => entry.quantity > 0);
    renderCart();
  }

  if (removeButton) {
    cart = cart.filter(
      (item) =>
        item.id !== removeButton.dataset.remove || item.variant !== removeButton.dataset.variant,
    );
    renderCart();
  }
});

productDetailContent.addEventListener("click", (event) => {
  const button = event.target.closest("[data-add-detail]");
  if (!button) return;

  const product = products.find((entry) => entry.id === button.dataset.addDetail);
  if (!product) return;
  if (getProductCartQuantity(product.id) >= product.stock) {
    showToast(`No hay más unidades disponibles de ${product.name}`);
    return;
  }

  const variant = document.querySelector("#product-variant").value;
  const existingItem = cart.find((item) => item.id === product.id && item.variant === variant);
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({ id: product.id, variant, quantity: 1 });
  }
  renderCart();
  productDialog.close();
  showToast(`${product.name} añadido al carrito`);
});

document.querySelector("#cart-open").addEventListener("click", () => setCartOpen(true));
document.querySelector("#cart-close").addEventListener("click", () => setCartOpen(false));
document.querySelector("#continue-shopping").addEventListener("click", () => setCartOpen(false));
cartOverlay.addEventListener("click", () => setCartOpen(false));

document.querySelector("#checkout-button").addEventListener("click", openCheckout);
document.querySelector("#orders-open").addEventListener("click", openOrders);
document.querySelector("#logout").addEventListener("click", () => {
  RitmoAuth.logout();
  currentUser = null;
  renderSession();
  if (ordersDialog.open) ordersDialog.close();
  showToast("Sesión cerrada.");
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

for (const dialog of [productDialog, checkoutDialog, ordersDialog]) {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

checkoutForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!checkoutForm.reportValidity()) return;

  if (!currentUser) {
    sessionStorage.setItem("ritmo-pending-checkout", "1");
    window.location.href = "login.html";
    return;
  }

  const formData = new FormData(checkoutForm);
  const customerName = formData.get("name").toString().trim();
  const totals = getTotals();
  const order = {
    id: `R-${Date.now().toString(36).toUpperCase()}`,
    userId: currentUser.id,
    userName: currentUser.name,
    userEmail: currentUser.email,
    customer: {
      name: customerName,
      email: formData.get("email").toString().trim(),
      phone: formData.get("phone").toString().trim(),
      address: formData.get("address").toString().trim(),
      city: formData.get("city").toString().trim(),
      postal: formData.get("postal").toString().trim(),
    },
    items: cart.map((item) => {
      const product = products.find((entry) => entry.id === item.id);
      return {
        name: product.name,
        variant: item.variant,
        quantity: item.quantity,
        unitPrice: product.price,
      };
    }),
    payment: formData.get("payment").toString(),
    subtotal: totals.subtotal,
    shipping: totals.shipping,
    total: totals.total,
    createdAt: new Date().toISOString(),
  };

  try {
    saveOrder(order);
  } catch (error) {
    console.error("No se pudo guardar el pedido de demostración:", error);
    showToast("No se pudo guardar el pedido en este navegador. Inténtalo de nuevo.");
    return;
  }

  cart = [];
  renderCart();
  checkoutForm.reset();
  checkoutDialog.close();
  setCartOpen(false);
  showToast(`Pedido de prueba confirmado. ¡Gracias, ${customerName}! No se realizó ningún cobro.`);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && cartDrawer.classList.contains("is-open")) {
    setCartOpen(false);
  }
});

restoreDemoSession();
initializeStore();
