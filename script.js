// script.js
let currentUser = JSON.parse(localStorage.getItem('mm_user')) || null;
let cart = JSON.parse(localStorage.getItem('mm_cart')) || [];

const appContent = document.getElementById('app-content');
const navMenu = document.getElementById('nav-menu');

// Главный роутер приложения
function navigateTo(page) {
    if (!currentUser && page !== 'auth') {
        page = 'auth';
    }
    
    // Проверка прав ТЗ (Защита 403)
    if (currentUser && currentUser.role === 'buyer' && page === 'seller') {
        appContent.innerHTML = '<h2 style="padding:40px; text-align:center; color:red;">Ошибка 403: Доступ в админку продавца запрещен!</h2>';
        return;
    }
    if (currentUser && currentUser.role === 'seller' && ['catalog', 'cart'].includes(page)) {
        page = 'seller';
    }

    updateHeader();

    if (page === 'auth') renderAuthPage();
    if (page === 'catalog') renderCatalogPage();
    if (page === 'cart') renderCartPage();
    if (page === 'seller') renderSellerPage();
}

function updateHeader() {
    if (!currentUser) { navMenu.innerHTML = ''; return; }
    let count = cart.reduce((s, i) => s + i.quantity, 0);
    
    let html = `<span style="font-weight:600; margin-right:15px;">${currentUser.name} (${currentUser.role === 'seller' ? 'Продавец' : 'Покупатель'})</span>`;
    if (currentUser.role === 'buyer') {
        html += `<button onclick="navigateTo('catalog')" class="btn">Каталог</button> `;
        html += `<button onclick="navigateTo('cart')" class="btn btn-primary">Корзина (${count})</button> `;
    }
    html += `<button onclick="logout()" class="btn btn-danger">Выйти</button>`;
    navMenu.innerHTML = html;
}

function logout() {
    currentUser = null;
    localStorage.removeItem('mm_user');
    localStorage.removeItem('mm_cart');
    cart = [];
    navigateTo('auth');
}

// --- СТРАНИЦА АВТОРИЗАЦИИ / РЕГИСТРАЦИИ ---
function renderAuthPage() {
    appContent.innerHTML = `
        <div class="auth-container" style="max-width:400px; margin:60px auto;">
            <div class="tabs" style="display:flex; gap:10px; margin-bottom:20px;">
                <button id="t-login" class="btn btn-primary" onclick="switchAuthTab(true)">Вход</button>
                <button id="t-reg" class="btn" onclick="switchAuthTab(false)">Регистрация</button>
            </div>
            <form id="a-form" class="card" style="padding:25px; border:1px solid #ddd; border-radius:15px; background:#fff;">
                <h2 id="f-title" style="margin-bottom:20px;">Войти</h2>
                <div class="form-group d-reg hidden" style="margin-bottom:12px;">
                    <label style="font-weight:600;">Ваше Имя</label>
                    <input type="text" id="a-name" style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                </div>
                <div class="form-group" style="margin-bottom:12px;">
                    <label style="font-weight:600;">Email</label>
                    <input type="email" id="a-email" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                </div>
                <div class="form-group" style="margin-bottom:15px;">
                    <label style="font-weight:600;">Пароль</label>
                    <input type="password" id="a-pass" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                </div>
                <div class="form-group d-reg hidden" style="margin-bottom:20px;">
                    <label style="font-weight:600;">Выберите роль:</label>
                    <select id="a-role" style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                        <option value="buyer">Я покупатель</option>
                        <option value="seller">Я продавец</option>
                    </select>
                </div>
                <button type="submit" id="s-btn" class="btn btn-primary" style="width:100%; padding:12px; font-size:16px;">Войти</button>
            </form>
        </div>`;

    window.isLoginMode = true;

    document.getElementById('a-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('a-email').value.trim();
        const password = document.getElementById('a-pass').value;
        const name = document.getElementById('a-name').value.trim();
        const role = document.getElementById('a-role').value;

        const url = window.isLoginMode ? '/api/login' : '/api/register';
        const bodyData = window.isLoginMode ? { email, password } : { name, email, password, role };

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyData)
            });

            if (response.ok) {
                const user = await response.json();
                currentUser = user;
                localStorage.setItem('mm_user', JSON.stringify(user));
                
                alert(window.isLoginMode ? 'Успешный вход!' : 'Регистрация успешна!');
                
                appContent.innerHTML = '';
                navigateTo(user.role === 'seller' ? 'seller' : 'catalog');
            } else {
                const txt = await response.text();
                alert('Ошибка: ' + txt);
            }
        } catch (err) {
            alert('Нет связи с Go-сервером.');
        }
    });
}

window.switchAuthTab = function(isLogin) {
    window.isLoginMode = isLogin;
    const dRegs = document.querySelectorAll('.d-reg');
    document.getElementById('f-title').innerText = isLogin ? "Войти" : "Регистрация";
    document.getElementById('s-btn').innerText = isLogin ? "Войти" : "Создать аккаунт";
    document.getElementById('t-login').className = isLogin ? "btn btn-primary" : "btn";
    document.getElementById('t-reg').className = isLogin ? "btn" : "btn btn-primary";

    dRegs.forEach(el => {
        if(isLogin) el.classList.add('hidden');
        else el.classList.remove('hidden');
    });
};

// --- СТРАНИЦА КАТАЛОГА (ПОКУПАТЕЛЬ) ---
async function renderCatalogPage() {
    try {
        const resP = await fetch('/api/products');
        const products = await resP.json();
        const resS = await fetch('/api/shops');
        const shops = await resS.json();

        appContent.innerHTML = `
            <div class="catalog-container" style="padding:30px;">
                <div class="filters-panel card" style="display:flex; gap:15px; margin-bottom:30px; padding:15px; background:#fff; border-radius:12px;">
                    <input type="text" id="f-search" placeholder="Поиск по названию..." style="padding:8px; border-radius:6px; border:1px solid #ccc; flex:1;">
                    <input type="number" id="f-min" placeholder="Цена от" style="padding:8px; border-radius:6px; border:1px solid #ccc; width:100px;">
                    <input type="number" id="f-max" placeholder="Цена до" style="padding:8px; border-radius:6px; border:1px solid #ccc; width:100px;">
                    <select id="f-shop" style="padding:8px; border-radius:6px; border:1px solid #ccc;">
                        <option value="">Все магазины</option>
                        ${shops.map(s => `<option value="${s.id}">${s.shopName}</option>`).join('')}
                    </select>
                </div>
                <div class="products-grid" id="grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap:25px;"></div>
            </div>`;

        const grid = document.getElementById('grid');
        const updateGrid = () => {
            const query = document.getElementById('f-search').value.toLowerCase();
            const min = parseFloat(document.getElementById('f-min').value) || 0;
            const max = parseFloat(document.getElementById('f-max').value) || Infinity;
            const shopId = document.getElementById('f-shop').value;

            const filtered = products.filter(p => p.name.toLowerCase().includes(query) && p.price >= min && p.price <= max && (!shopId || p.shopId === shopId));

            grid.innerHTML = filtered.length === 0 ? '<p style="grid-column:1/-1; text-align:center; padding:20px;">Товаров нет</p>' : filtered.map(p => `
                <div class="card product-card" style="padding:20px; border-radius:20px; background:#fff; border:1px solid #eee; position:relative;">
                    ${p.stock === 0 ? '<div class="badge-out" style="position:absolute; background:red; color:#fff; padding:4px 8px; font-size:12px; right:10px; top:10px; border-radius:6px;">Нет в наличии</div>' : ''}
                    <img src="${p.imageUrl || 'https://via.placeholder.com/150'}" style="width:100%; height:150px; object-fit:cover; border-radius:12px; margin-bottom:15px;">
                    <h3>${p.name}</h3>
                    <p style="font-size:20px; font-weight:bold; color:#6C5CE7; margin:10px 0;">${p.price} ₽</p>
                    <button onclick="addToCart('${p.id}', '${p.name}', ${p.price}, ${p.stock})" class="btn btn-primary" style="width:100%;" ${p.stock === 0 ? 'disabled' : ''}>В корзину</button>
                </div>
            `).join('');
        };

        document.querySelector('.filters-panel').addEventListener('input', updateGrid);
        updateGrid();
    } catch (e) {
        appContent.innerHTML = '<h3>Ошибка загрузки каталога</h3>';
    }
}

window.addToCart = function(id, name, price, stock) {
    let item = cart.find(i => i.productId === id);
    if(item) {
        if (item.quantity >= stock) { alert('Больше товара нет на складе!'); return; }
        item.quantity++;
    } else {
        cart.push({ productId: id, productName: name, price: price, quantity: 1 });
    }
    localStorage.setItem('mm_cart', JSON.stringify(cart));
    updateHeader();
    alert('Товар добавлен!');
};

// --- СТРАНИЦА КОРЗИНЫ ---
function renderCartPage() {
    const total = cart.reduce((s, i) => s + (i.price * i.quantity), 0);
    appContent.innerHTML = `
        <div class="card" style="max-width:600px; margin:40px auto; padding:30px; background:#fff; border-radius:15px;">
            <h2>Корзина</h2>
            <div style="margin:20px 0;">
                ${cart.length === 0 ? '<p>Пусто</p>' : cart.map(item => `
                    <div style="display:flex; justify-content:space-between; margin-bottom:15px; border-bottom:1px solid #eee; padding-bottom:10px;">
                        <div><h4>${item.productName}</h4><p>${item.price} ₽</p></div>
                        <div><b>${item.quantity} шт.</b></div>
                    </div>
                `).join('')}
            </div>
            <h3>Итого: ${total} ₽</h3>
            <button onclick="checkout()" class="btn btn-primary" style="width:100%; margin-top:20px;" ${cart.length === 0 ? 'disabled' : ''}>Оформить заказ</button>
        </div>`;
}

window.checkout = function() {
    alert('Спасибо за покупку! (Имитация оформления)');
    cart = [];
    localStorage.setItem('mm_cart', JSON.stringify([]));
    navigateTo('catalog');
};

// --- ПАНЕЛЬ ПРОДАВЦА ---
async function renderSellerPage() {
    // Безопасная проверка: если магазин пустой, null или undefined
    if (!currentUser.sellerShopId || currentUser.sellerShopId === "") {
        appContent.innerHTML = `
            <div class="card" style="max-width:500px; margin:50px auto; padding:30px; background:#fff; border-radius:15px; border:1px solid #eee;">
                <h2>Создать ваш магазин</h2>
                <p style="color: gray; margin-bottom: 20px;">Перед добавлением товаров вам необходимо зарегистрировать свой магазин.</p>
                <form id="shop-form">
                    <div class="form-group" style="margin-bottom:15px;">
                        <label style="font-weight:600;">Название магазина</label>
                        <input type="text" id="s-name" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                    </div>
                    <div class="form-group" style="margin-bottom:15px;">
                        <label style="font-weight:600;">Описание бизнеса</label>
                        <textarea id="s-desc" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc; min-height:80px;"></textarea>
                    </div>
                    <div class="form-group" style="margin-bottom:20px;">
                        <label style="font-weight:600;">Контактный телефон</label>
                        <input type="text" id="s-phone" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                    </div>
                    <button type="submit" class="btn btn-primary" style="width:100%; padding:12px; font-size:16px;">Открыть бизнес</button>
                </form>
            </div>`;

        document.getElementById('shop-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const shopData = {
                sellerId: currentUser.id,
                shopName: document.getElementById('s-name').value.trim(),
                description: document.getElementById('s-desc').value.trim(),
                phone: document.getElementById('s-phone').value.trim()
            };

            try {
                const res = await fetch('/api/shops', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(shopData)
                });

                if (res.ok) {
                    const createdShop = await res.json();
                    
                    // Обновляем id созданного магазина в памяти и localStorage
                    currentUser.sellerShopId = createdShop.id;
                    localStorage.setItem('mm_user', JSON.stringify(currentUser));
                    
                    alert('Магазин успешно создан! Теперь вы можете управлять товарами.');
                    
                    appContent.innerHTML = '';
                    renderSellerPage(); 
                } else {
                    alert('Ошибка при создании магазина');
                }
            } catch (err) {
                alert('Нет связи с сервером');
            }
        });
    } else {
        // ЕСЛИ МАГАЗИН УЖЕ ЕСТЬ — ПОКАЗЫВАЕМ КРУД-ИНТЕРФЕЙС ТОВАРОВ
        try {
            const resP = await fetch('/api/products');
            let allProds = await resP.json();
            
            // Если сервер отдал null, страхуемся массивом
            if (!Array.isArray(allProds)) allProds = [];

            const myProds = allProds.filter(p => p.shopId === currentUser.sellerShopId);

            appContent.innerHTML = `
                <div style="padding:30px; display:grid; grid-template-columns:1fr 2fr; gap:30px; max-width:1200px; margin:0 auto;">
                    
                    <div class="card" style="background:#fff; padding:25px; border-radius:15px; border:1px solid #eee; height:fit-content;">
                        <h3 id="form-t" style="margin-bottom:15px;">Добавить новый товар</h3>
                        <form id="p-form">
                            <input type="hidden" id="p-id">
                            <div class="form-group" style="margin-bottom:12px;">
                                <label style="font-weight:600;">Название товара</label>
                                <input type="text" id="p-name" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                            </div>
                            <div class="form-group" style="margin-bottom:12px;">
                                <label style="font-weight:600;">URL картинки</label>
                                <input type="url" id="p-img" placeholder="https://..." style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                            </div>
                            <div class="form-group" style="margin-bottom:12px;">
                                <label style="font-weight:600;">Цена (₽)</label>
                                <input type="number" id="p-price" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                            </div>
                            <div class="form-group" style="margin-bottom:20px;">
                                <label style="font-weight:600;">Количество на складе (шт.)</label>
                                <input type="number" id="p-stock" required style="width:100%; padding:10px; margin-top:5px; border-radius:8px; border:1px solid #ccc;">
                            </div>
                            <button type="submit" class="btn btn-primary" style="width:100%; padding:12px; font-size:15px;">Сохранить товар</button>
                        </form>
                    </div>

                    <div class="card" style="background:#fff; padding:25px; border-radius:15px; border:1px solid #eee;">
                        <h3 style="margin-bottom:15px;">Товары вашего магазина</h3>
                        <div style="overflow-x:auto;">
                            <table style="width:100%; border-collapse:collapse; text-align:left;">
                                <thead>
                                    <tr style="border-bottom:2px solid #eee; color:gray; font-size:14px;">
                                        <th style="padding:10px 5px;">Название</th>
                                        <th style="padding:10px 5px;">Цена</th>
                                        <th style="padding:10px 5px;">Склад</th>
                                        <th style="padding:10px 5px; text-align:right;">Действия</th>
                                    </tr>
                                </thead>
                                <tbody id="p-list">
                                    ${myProds.length === 0 ? `
                                        <tr>
                                            <td colspan="4" style="padding:30px; text-align:center; color:gray;">У вас пока нет добавленных товаров. Используйте форму слева!</td>
                                        </tr>
                                    ` : myProds.map(p => `
                                        <tr style="border-bottom:1px solid #f9f9f9;">
                                            <td style="padding:15px 5px;">
                                                <div style="display:flex; align-items:center; gap:10px;">
                                                    <img src="${p.imageUrl || 'https://via.placeholder.com/40'}" style="width:40px; height:40px; object-fit:cover; border-radius:6px;">
                                                    <b>${p.name}</b>
                                                </div>
                                            </td>
                                            <td style="padding:15px 5px; font-weight:600; color:#6C5CE7;">${p.price} ₽</td>
                                            <td style="padding:15px 5px;">${p.stock} шт.</td>
                                            <td style="padding:15px 5px; text-align:right;">
                                                <button onclick="editProduct('${p.id}','${p.name}','${p.imageUrl}',${p.price},${p.stock})" class="btn" style="padding:6px 12px; font-size:13px; margin-right:5px;">Ред.</button>
                                                <button onclick="deleteProduct('${p.id}')" class="btn btn-danger" style="padding:6px 12px; font-size:13px;">Удал.</button>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>

                </div>`;

            // Обработчик формы создания/редактирования товаров
            document.getElementById('p-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const prodData = {
                    id: document.getElementById('p-id').value,
                    shopId: currentUser.sellerShopId,
                    name: document.getElementById('p-name').value.trim(),
                    imageUrl: document.getElementById('p-img').value.trim(),
                    price: parseFloat(document.getElementById('p-price').value),
                    stock: parseInt(document.getElementById('p-stock').value)
                };

                await fetch('/api/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(prodData)
                });
                
                appContent.innerHTML = '';
                renderSellerPage(); 
            });

        } catch (err) {
            console.error(err);
            appContent.innerHTML = '<h3 style="text-align:center; padding:30px;">Ошибка загрузки товаров</h3>';
        }
    }
}

window.editProduct = function(id, name, img, price, stock) {
    document.getElementById('p-id').value = id;
    document.getElementById('p-name').value = name;
    document.getElementById('p-img').value = img;
    document.getElementById('p-price').value = price;
    document.getElementById('p-stock').value = stock;
    document.getElementById('form-t').innerText = "Редактировать товар";
};

window.deleteProduct = async function(id) {
    if(confirm('Удалить товар?')) {
        await fetch(`/api/products?id=${id}`, { method: 'DELETE' });
        appContent.innerHTML = '';
        renderSellerPage();
    }
};

document.addEventListener('DOMContentLoaded', () => { 
    navigateTo(currentUser ? (currentUser.role === 'seller' ? 'seller' : 'catalog') : 'auth'); 
});