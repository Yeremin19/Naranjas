/* Sistema de ventas mejorado para Juguería de Jhosep
   - Carrito persistente
   - Buscador
   - Sidebar cart
   - Descuento automático >= S/20 (10%)
   - Formulario cliente antes de pagar
   - Generar comprobante imprimible (nueva ventana)
*/

///// DATOS DE PRODUCTOS /////
const PRODUCTS = [
    { id: 'j250', name: 'Jugo Natural - 250ml', price: 2.50, desc: 'Jugo de naranja recién exprimido, sin conservantes ni azúcares añadidos', thumbEmoji: '🥤' },
    { id: 'j500', name: 'Jugo Natural - 500ml', price: 5.00, desc: 'Botella grande para compartir o para todo el día, 100% natural', thumbEmoji: '🧃' },
    { id: 'smth', name: 'Smoothie de Naranja', price: 3.00, desc: 'Delicioso smoothie con pulpa de naranja, yogurt natural y miel', thumbEmoji: '🍧' },
    { id: 'mix', name: 'Mix Vitamínico', price: 4.00, desc: 'Jugo de naranja con zanahoria y jengibre, perfecto para tu salud', thumbEmoji: '🥕' }
];

///// ESTADO /////
let cart = [];
const DISCOUNT_THRESHOLD = 20.00;
const DISCOUNT_RATE = 0.10; // 10%
const STORAGE_KEY = 'jhosep_cart_v1';
const THEME_KEY = 'jhosep_theme';

///// SELECTORES DOM /////
const productosGrid = document.getElementById('productosGrid');
const searchInput = document.getElementById('searchInput');
const cartToggle = document.getElementById('cartToggle');
const cartSidebar = document.getElementById('cartSidebar');
const closeCartBtn = document.getElementById('closeCart');
const cartItemsEl = document.getElementById('cartItems');
const cartCountEl = document.getElementById('cartCount');
const subtotalText = document.getElementById('subtotalText');
const totalText = document.getElementById('totalText');
const discountRow = document.getElementById('discountRow');
const discountText = document.getElementById('discountText');
const checkoutBtn = document.getElementById('checkoutBtn');
const clearCartBtn = document.getElementById('clearCartBtn');
const toastEl = document.getElementById('toast');
const themeToggle = document.getElementById('themeToggle');

const clientModal = document.getElementById('clientModal');
const clientForm = document.getElementById('clientForm');
const cancelClientBtn = document.getElementById('cancelClient');

///// INICIALIZACIÓN /////
document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    loadCart();
    renderProducts(PRODUCTS);
    setupEventListeners();
});

///// RENDER PRODUCTOS /////
function renderProducts(list){
    productosGrid.innerHTML = '';
    if (!list || list.length === 0) {
        productosGrid.innerHTML = `<p style="color:var(--muted)">No se encontraron productos.</p>`;
        return;
    }
    list.forEach(p => {
        const card = document.createElement('article');
        card.className = 'card';
        card.innerHTML = `
            <div class="product-thumb" aria-hidden="true">${p.thumbEmoji}</div>
            <h3>${p.name}</h3>
            <p>${p.desc}</p>
            <div class="price">S/ ${p.price.toFixed(2)}</div>
            <div class="card-actions">
                <button class="btn add" data-id="${p.id}">Agregar</button>
                <button class="btn info" data-id="${p.id}">Detalles</button>
            </div>
        `;
        productosGrid.appendChild(card);
    });
}

///// EVENTOS /////
function setupEventListeners(){
    // Buscador
    searchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = PRODUCTS.filter(p => p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q));
        renderProducts(filtered);
    });

    // Delegación para botones en productos
    productosGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const id = btn.dataset.id;
        if (btn.classList.contains('add')) addToCartById(id);
        if (btn.classList.contains('info')) showToast('Próximamente: más detalles del producto');
    });

    // Toggle carrito
    cartToggle.addEventListener('click', () => toggleCart(true));
    closeCartBtn.addEventListener('click', () => toggleCart(false));
    clearCartBtn.addEventListener('click', clearCart);

    // Checkout abre modal de datos de cliente
    checkoutBtn.addEventListener('click', () => {
        if (cart.length === 0) { showToast('Tu carrito está vacío'); return; }
        openClientModal();
    });

    // Cliente modal eventos
    clientForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cliente = {
            name: clientForm.clientName.value.trim(),
            phone: clientForm.clientPhone.value.trim(),
            address: clientForm.clientAddress?.value?.trim() || ''
        };
        if (!cliente.name || !cliente.phone) {
            showToast('Por favor completa tu nombre y teléfono');
            return;
        }
        // generar comprobante e "imprimir" (abrir ventana)
        generateReceipt(cliente);
        // limpiar carrito
        cart = [];
        saveCart();
        renderCart();
        toggleCart(false);
        closeClientModal();
        showToast('Pedido confirmado. Se abrió la boleta para imprimir.');
    });

    cancelClientBtn.addEventListener('click', closeClientModal);

    // Tema
    themeToggle.addEventListener('click', toggleTheme);

    // Delegación en carrito para controles (+ - eliminar)
    cartItemsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const idx = Number(btn.dataset.index);
        if (btn.classList.contains('inc')) changeQuantity(idx, 1);
        if (btn.classList.contains('dec')) changeQuantity(idx, -1);
        if (btn.classList.contains('remove')) removeFromCart(idx);
    });

    // Form de contacto simple
    const contactForm = document.getElementById('contactForm');
    contactForm.addEventListener('submit', (e) => {
        e.preventDefault();
        showToast('Gracias. Mensaje enviado.');
        contactForm.reset();
    });
}

///// FUNCIONES DE CARRITO /////
function addToCartById(id){
    const product = PRODUCTS.find(p => p.id === id);
    if (!product) return;
    const existing = cart.find(i => i.id === id);
    if (existing) existing.qty += 1;
    else cart.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
    saveCart();
    renderCart();
    showAddAnimation();
    showToast(`${product.name} agregado al carrito`);
    // abrir sidebar brevemente para confirmar (opcional)
    toggleCart(true);
}

function changeQuantity(index, delta){
    if (!cart[index]) return;
    cart[index].qty += delta;
    if (cart[index].qty <= 0) cart.splice(index,1);
    saveCart();
    renderCart();
}

function removeFromCart(index){
    if (!cart[index]) return;
    cart.splice(index,1);
    saveCart();
    renderCart();
}

function clearCart(){
    if (!confirm('¿Vaciar el carrito?')) return;
    cart = [];
    saveCart();
    renderCart();
    showToast('Carrito vaciado');
}

function calculateTotals(){
    const subtotal = cart.reduce((s,i) => s + (i.price * i.qty), 0);
    let discount = 0;
    if (subtotal >= DISCOUNT_THRESHOLD) discount = subtotal * DISCOUNT_RATE;
    const total = subtotal - discount;
    return { subtotal, discount, total };
}

///// RENDER CARRITO /////
function renderCart(){
    cartItemsEl.innerHTML = '';
    if (cart.length === 0){
        cartItemsEl.innerHTML = '<p style="color:var(--muted); padding:1rem">Tu carrito está vacío.</p>';
    } else {
        cart.forEach((item, idx) => {
            const el = document.createElement('div');
            el.className = 'cart-item';
            el.innerHTML = `
                <div class="meta">
                    <div style="font-weight:700">${item.name}</div>
                    <div style="color:var(--muted)">S/ ${item.price.toFixed(2)} x ${item.qty} = S/ ${(item.price*item.qty).toFixed(2)}</div>
                </div>
                <div>
                    <div class="qty-controls">
                        <button class="btn dec" data-index="${idx}" title="Disminuir">−</button>
                        <button class="btn inc" data-index="${idx}" title="Aumentar">+</button>
                    </div>
                    <div style="margin-top:.4rem; text-align:right;">
                        <button class="btn remove" data-index="${idx}" title="Eliminar">Eliminar</button>
                    </div>
                </div>
            `;
            cartItemsEl.appendChild(el);
        });
    }

    const totals = calculateTotals();
    subtotalText.textContent = `S/ ${totals.subtotal.toFixed(2)}`;
    if (totals.discount > 0) {
        discountRow.style.display = 'flex';
        discountText.textContent = `- S/ ${totals.discount.toFixed(2)}`;
    } else {
        discountRow.style.display = 'none';
    }
    totalText.textContent = `S/ ${totals.total.toFixed(2)}`;
    cartCountEl.textContent = cart.reduce((s,i) => s + i.qty, 0);
}

///// PERSISTENCIA /////
function saveCart(){
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch(e){
        console.error('No se pudo guardar carrito', e);
    }
}
function loadCart(){
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) cart = JSON.parse(raw);
    } catch(e){ cart = []; }
    renderCart();
}

///// TOAST SIMPLE /////
let toastTimer;
function showToast(msg, ms = 2600){
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=> toastEl.classList.remove('show'), ms);
}

///// SIDEBAR CONTROL /////
function toggleCart(open){
    if (open) { cartSidebar.classList.add('open'); cartSidebar.setAttribute('aria-hidden','false'); }
    else { cartSidebar.classList.remove('open'); cartSidebar.setAttribute('aria-hidden','true'); }
}

///// ANIMACIÓN "AGREGAR" /////
function showAddAnimation(){
    // simple pulse on cart btn
    cartToggle.animate([{ transform:'scale(1)' }, { transform:'scale(1.08)' }, { transform:'scale(1)' }], { duration: 380 });
}

///// CLIENT MODAL /////
function openClientModal(){ clientModal.classList.add('open'); clientModal.setAttribute('aria-hidden','false'); }
function closeClientModal(){ clientModal.classList.remove('open'); clientModal.setAttribute('aria-hidden','true'); }

///// GENERAR BOLETA / COMPROBANTE (IMPRIMIR) /////
function generateReceipt(cliente){
    const totals = calculateTotals();
    const now = new Date();
    const dateString = now.toLocaleString();

    const itemsHtml = cart.map(i => `
        <tr>
            <td style="padding:6px 8px">${i.name}</td>
            <td style="padding:6px 8px; text-align:right">S/ ${i.price.toFixed(2)}</td>
            <td style="padding:6px 8px; text-align:center">${i.qty}</td>
            <td style="padding:6px 8px; text-align:right">S/ ${(i.price*i.qty).toFixed(2)}</td>
        </tr>`).join('');

    const addressHtml = cliente.address ? `<div><strong>Dirección:</strong> ${escapeHtml(cliente.address)}</div>` : '';

    const html = `
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Boleta - Juguería de Jhosep</title>
<style>
 body{ font-family: Arial, sans-serif; padding:20px; color:#222; }
 .header{ display:flex; justify-content:space-between; align-items:center; }
 table{ width:100%; border-collapse:collapse; margin-top:12px; }
 th{ text-align:left; padding:8px; border-bottom:1px solid #ddd; }
 td{ border-bottom:1px solid #f3f3f3; }
 .right{ text-align:right; }
 .total{ font-weight:700; font-size:1.1rem; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h2>Juguería de Jhosep</h2>
      <div>Parque Ginebra, Huaraz</div>
      <div>Tel: +51 964 570 455</div>
    </div>
    <div>
      <div><strong>Fecha:</strong> ${dateString}</div>
      <div><strong>Cliente:</strong> ${escapeHtml(cliente.name)}</div>
      <div><strong>Teléfono:</strong> ${escapeHtml(cliente.phone)}</div>
      ${addressHtml}
    </div>
  </div>

  <table>
    <thead>
      <tr><th>Producto</th><th style="text-align:right">Precio</th><th style="text-align:center">Cant</th><th style="text-align:right">Total</th></tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div style="margin-top:12px; width:100%; display:flex; justify-content:flex-end;">
    <div style="width:320px;">
      <div style="display:flex; justify-content:space-between;"><div>Subtotal</div><div>S/ ${totals.subtotal.toFixed(2)}</div></div>
      ${totals.discount>0 ? `<div style="display:flex; justify-content:space-between;"><div>Descuento</div><div>- S/ ${totals.discount.toFixed(2)}</div></div>` : ''}
      <hr/>
      <div style="display:flex; justify-content:space-between;" class="total"><div>Total</div><div>S/ ${totals.total.toFixed(2)}</div></div>
    </div>
  </div>

  <p style="margin-top:18px; color:#666;">Gracias por tu compra. Tu pedido será preparado y enviado pronto.</p>

  <script>
    window.onload = function(){ window.print(); }
  </script>
</body>
</html>
    `;

    const w = window.open('', '_blank');
    if (!w) {
        alert('Por favor permite ventanas emergentes para generar la boleta.');
        return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
}

function escapeHtml(text){
    if (!text) return '';
    return text.replace(/[&<>"'`]/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','`':'&#96;' })[m]);
}

///// TEMA OSCURO /////
function toggleTheme(){
    const isDark = document.body.classList.toggle('dark-theme');
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    themeToggle.textContent = isDark ? '☀️' : '🌙';
}
function loadTheme(){
    const t = localStorage.getItem(THEME_KEY);
    if (t === 'dark') {
        document.body.classList.add('dark-theme');
        themeToggle.textContent = '☀️';
    } else {
        themeToggle.textContent = '🌙';
    }
}

///// UTILIDADES /////
function openWhatsApp(){
    const text = encodeURIComponent('Hola, quiero pedir jugo de naranja. ¿Tienen delivery?');
    window.open(`https://wa.me/51964570455?text=${text}`, '_blank');
}
function showAddNotification(msg){
    showToast(msg || 'Agregado al carrito');
}

// small helper: open cart if adding after render
// render inicial
renderCart();
