const state = {
  query: "",
  section: "Все",
  chain: "Все",
  promo: false,
  maxPrice: 450,
  sort: "cheap",
  heroId: "milk-prostokvashino-25",
  mapProduct: "milk-prostokvashino-25",
  district: "Все",
};

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const SECTIONS = ["Все", ...new Set(PRODUCTS.map((p) => p.section))];
let mapInstance = null;

const app = document.querySelector("#app");

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function chainById(id) {
  return CHAINS.find((chain) => chain.id === id);
}

function offers(product) {
  return CHAINS.map((chain) => {
    const row = product.prices[chain.id];
    if (!row) return { ...chain, price: null, date: "", promo: false };
    return { ...chain, price: row.price, date: row.date, promo: Boolean(row.promo) };
  });
}

function available(product) {
  return offers(product).filter((offer) => offer.price != null);
}

function minPrice(product) {
  return Math.min(...available(product).map((offer) => offer.price));
}

function maxPrice(product) {
  return Math.max(...available(product).map((offer) => offer.price));
}

function isBest(offer, product) {
  return offer.price != null && offer.price === minPrice(product);
}

function money(value) {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function when(iso) {
  if (!iso) return "";
  const [, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

function specs(product) {
  return [product.brand, product.pack, product.fat].filter(Boolean).join(" · ");
}

function bestChains(product) {
  return available(product).filter((offer) => isBest(offer, product));
}

function savingsText(product) {
  const low = minPrice(product);
  const high = maxPrice(product);
  const winners = bestChains(product);
  const names = winners.map((offer) => offer.name).join(" и ");
  if (winners.length === available(product).length) {
    return `Везде ${money(low)} ₽`;
  }
  const gap = high - low;
  const verb = winners.length > 1 ? "Одинаково дешевле" : "Дешевле";
  return `${verb} в «${names}» — на ${money(gap)} ₽, чем в самом дорогом магазине`;
}

function heroSavings(product) {
  const winners = bestChains(product);
  const others = available(product).filter((offer) => !isBest(offer, product));
  const nearest = others.sort((a, b) => a.price - b.price)[0];
  if (!nearest) return `Везде ${money(minPrice(product))} ₽`;
  const gap = nearest.price - minPrice(product);
  const where = winners.map((offer) => offer.name).join(" и ");
  return `${product.name} «${product.brand}» дешевле в «${where}» на ${money(gap)} ₽`;
}

function priceRows(product, large) {
  const tied = bestChains(product).length > 1;
  return offers(product).map((offer) => {
    const best = isBest(offer, product);
    if (offer.price == null) {
      return `<div class="${large ? "price-card" : "price-row"} absent">
        <i class="dot" style="background:${offer.color}"></i>
        <div><div class="price-name">${esc(offer.name)}</div><p class="price-meta small muted">нет этой позиции</p></div>
        <div class="amount">—</div>
      </div>`;
    }
    const label = best ? (tied ? "одна из низких" : "самая низкая") : offer.promo ? "акция" : `проверено ${when(offer.date)}`;
    return `<div class="${large ? "price-card" : "price-row"}${best ? " best" : ""}">
      <i class="dot" style="background:${best ? "#0f7a45" : offer.color}"></i>
      <div>
        <div class="price-name">${esc(offer.name)}${offer.promo ? '<span class="badge">акция</span>' : ""}</div>
        <p class="price-meta small ${best ? "" : "muted"}">${esc(label)}${best ? ` · ${when(offer.date)}` : ""}</p>
      </div>
      <div class="amount">${money(offer.price)} ₽</div>
    </div>`;
  }).join("");
}

function filteredProducts() {
  const query = state.query.trim().toLowerCase();
  let list = PRODUCTS.filter((product) => {
    const hay = `${product.name} ${product.brand} ${product.section} ${product.pack} ${product.fat}`.toLowerCase();
    if (query && !hay.includes(query)) return false;
    if (state.section !== "Все" && product.section !== state.section) return false;
    if (state.chain !== "Все" && product.prices[state.chain] == null) return false;
    if (state.promo && !offers(product).some((offer) => offer.promo)) return false;
    if (minPrice(product) > state.maxPrice) return false;
    return true;
  });
  const sorters = {
    cheap: (a, b) => minPrice(a) - minPrice(b),
    gap: (a, b) => (maxPrice(b) - minPrice(b)) - (maxPrice(a) - minPrice(a)),
    name: (a, b) => a.name.localeCompare(b.name, "ru") || a.brand.localeCompare(b.brand, "ru"),
  };
  return list.sort(sorters[state.sort]);
}

function setNav(view) {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    const on = link.dataset.nav === view;
    if (on) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function destroyMap() {
  if (mapInstance) {
    mapInstance.remove();
    mapInstance = null;
  }
}

function renderHome() {
  destroyMap();
  const featured = ["milk-prostokvashino-25", "eggs-c1-10", "buckwheat-uvelka", "butter-prostokvashino-825"];
  const product = PRODUCTS.find((item) => item.id === state.heroId) || PRODUCTS[0];
  app.innerHTML = `
    <section class="hero">
      <div>
        <p class="kicker">Псков · четыре магазина · один товар</p>
        <h1>Где эта пачка дешевле — без четырёх приложений</h1>
        <p class="lede">Выбираете молоко, хлеб или гречку и сразу видите цену в «Пятёрочке», «Магните», «Ленте» и «Красном &amp; Белом». Сравниваем только одинаковое: тот же бренд, объём и жирность. Самая низкая цена — зелёным.</p>
        <form class="actions" id="home-search">
          <input class="search" style="max-width:320px" name="q" placeholder="Например, молоко 2,5%" aria-label="Найти товар">
          <button class="btn" type="submit">Найти в каталоге</button>
          <a class="btn ghost" href="#map">Смотреть карту</a>
        </form>
      </div>
      <article class="tag" aria-live="polite">
        <div class="tag-top">
          <strong>${esc(product.name)}</strong>
          <span class="small muted">${esc(product.pack)}</span>
        </div>
        <p class="small" style="margin:0">${esc(specs(product))}</p>
        <div class="switcher">
          ${featured.map((id) => {
            const item = PRODUCTS.find((product) => product.id === id);
            return `<button class="choice" type="button" data-hero="${id}" aria-pressed="${id === product.id}">${esc(item.name)}</button>`;
          }).join("")}
        </div>
        <div class="prices">${priceRows(product, false)}</div>
        <p class="best-note">${esc(heroSavings(product))}</p>
      </article>
    </section>

    <section class="block">
      <p class="section-label">01 — Проблема</p>
      <h2>Один продукт, четыре разных ценника</h2>
      <div class="split">
        <div class="panel">
          <p>В Пскове одни и те же продукты стоят по-разному в «Пятёрочке», «Магните», «Ленте» и «Красном &amp; Белом». Чтобы понять, где молоко дешевле, нужно открыть приложение каждой сети.</p>
          <p>В поиске рядом оказываются другие марки, другая жирность и другая фасовка. Честно сравнить такую выдачу сложно.</p>
        </div>
        <div class="panel">
          <p>Готовые сервисы вроде Едадила и Lookoshko, как и приложения самих сетей, собраны не под этот вопрос. Покупателю в Пскове нужен короткий ответ: вот эта пачка и вот где она дешевле сегодня.</p>
        </div>
      </div>
    </section>

    <section class="block">
      <p class="section-label">02 — Решение</p>
      <h2>Один запрос — понятный ответ</h2>
      <div class="split">
        <div class="panel">
          <p>В каталоге товар уже собран как одна позиция: бренд, объём, жирность. Рядом четыре цены и дата проверки. Зеленая цена — самая низкая.</p>
          <p>Есть поиск и фильтры: раздел, сеть, акции и потолок цены. На карте видно, в каком районе стоит магазин с этой ценой.</p>
        </div>
        <div class="panel">
          <p>Цены лежат отдельной таблицей в <code>js/data.js</code>. Чтобы обновить ценник, достаточно поменять число и дату — вёрстку открывать не нужно.</p>
          <p class="note">В этой версии числа учебные: каталог показывает, как сравнение будет выглядеть, когда появятся цены с реальных полок.</p>
        </div>
      </div>
    </section>

    <section class="block">
      <p class="section-label">03 — Как мы это делали</p>
      <h2>От чужих сервисов к первой версии</h2>
      <ol class="steps">
        <li><span class="num">01</span><span>Посмотрели Едадил, Lookoshko и приложения сетей и отметили, чего не хватает покупателю в Пскове.</span></li>
        <li><span class="num">02</span><span>Оставили один сценарий: запрос → где купить дешевле ту же самую позицию.</span></li>
        <li><span class="num">03</span><span>Собрали структуру: каталог, страница товара, карта магазинов.</span></li>
        <li><span class="num">04</span><span>Наполнили каталог популярными товарами и сделали первую рабочую версию.</span></li>
        <li><span class="num">05</span><span>Подключили карту и вынесли цены в таблицу, чтобы обновлять их без правки страниц.</span></li>
      </ol>
    </section>

    <section class="block">
      <p class="section-label">04 — Что дальше</p>
      <h2>С ценников, а не из примера</h2>
      <div class="next-grid">
        <article><h3>Реальные цены</h3><p>Пройти полки и заменить учебные числа датами проверки.</p></article>
        <article><h3>Больше точек</h3><p>Добавить магазины и районы в ту же таблицу адресов.</p></article>
        <article><h3>История</h3><p>Копить прошлые цены, чтобы видеть, это акция или обычный ценник.</p></article>
        <article><h3>Обновление</h3><p>Со временем забирать цены автоматически, а не руками.</p></article>
      </div>
    </section>
  `;

  app.querySelector("#home-search").addEventListener("submit", (event) => {
    event.preventDefault();
    state.query = new FormData(event.currentTarget).get("q").toString();
    location.hash = "#catalog";
  });
  app.querySelectorAll("[data-hero]").forEach((button) => {
    button.addEventListener("click", () => {
      state.heroId = button.dataset.hero;
      renderHome();
    });
  });
}

function renderCatalog() {
  destroyMap();
  const list = filteredProducts();
  const chips = (items, key) => items.map((item) => {
    const pressed = state[key] === item;
    const label = item === "Все" ? "Все" : key === "chain" ? chainById(item).name : item;
    return `<button class="chip" type="button" data-filter="${key}" data-value="${esc(item)}" aria-pressed="${pressed}">${esc(label)}</button>`;
  }).join("");

  app.innerHTML = `
    <section class="catalog-head">
      <div>
        <p class="kicker">Каталог</p>
        <h1>Одинаковые товары</h1>
      </div>
      <p class="count" id="count">${list.length} из ${PRODUCTS.length}</p>
    </section>
    <div class="toolbar">
      <input class="search" id="q" value="${esc(state.query)}" placeholder="Поиск по названию, бренду, объёму" aria-label="Поиск">
      <div class="filters" aria-label="Раздел">${chips(SECTIONS, "section")}</div>
      <div class="filters" aria-label="Сеть">
        <button class="chip" type="button" data-filter="chain" data-value="Все" aria-pressed="${state.chain === "Все"}">Все сети</button>
        ${chips(CHAINS.map((chain) => chain.id), "chain")}
      </div>
      <div class="filters">
        <button class="chip" type="button" id="promo" aria-pressed="${state.promo}">Только акции</button>
        <label class="range-wrap"><span id="max-label">до ${money(state.maxPrice)} ₽</span>
          <input id="max" type="range" min="40" max="450" step="1" value="${state.maxPrice}" aria-label="Максимальная цена">
        </label>
        <select id="sort" aria-label="Сортировка">
          <option value="cheap" ${state.sort === "cheap" ? "selected" : ""}>Сначала дешёвые</option>
          <option value="gap" ${state.sort === "gap" ? "selected" : ""}>Где больше разница</option>
          <option value="name" ${state.sort === "name" ? "selected" : ""}>По названию</option>
        </select>
      </div>
    </div>
    <div id="results"></div>
  `;
  paintResults();

  const search = app.querySelector("#q");
  search.addEventListener("input", () => {
    state.query = search.value;
    paintResults();
  });
  app.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state[button.dataset.filter] = button.dataset.value;
      renderCatalog();
    });
  });
  app.querySelector("#promo").addEventListener("click", () => {
    state.promo = !state.promo;
    renderCatalog();
  });
  app.querySelector("#max").addEventListener("input", (event) => {
    state.maxPrice = Number(event.target.value);
    app.querySelector("#max-label").textContent = `до ${money(state.maxPrice)} ₽`;
    paintResults();
  });
  app.querySelector("#sort").addEventListener("change", (event) => {
    state.sort = event.target.value;
    paintResults();
  });
}

function paintResults() {
  const list = filteredProducts();
  const count = app.querySelector("#count");
  const results = app.querySelector("#results");
  if (count) count.textContent = `${list.length} из ${PRODUCTS.length}`;
  if (!results) return;
  results.innerHTML = list.length
    ? `<div class="grid">${list.map(card).join("")}</div>`
    : `<div class="empty"><p>Ничего не нашлось. Сбросьте фильтр или поищите иначе.</p><button class="btn" type="button" id="reset">Сбросить</button></div>`;
  const reset = results.querySelector("#reset");
  if (reset) {
    reset.addEventListener("click", () => {
      state.query = "";
      state.section = "Все";
      state.chain = "Все";
      state.promo = false;
      state.maxPrice = 450;
      renderCatalog();
    });
  }
}

function card(product) {
  const cells = offers(product).map((offer) => {
    const short = esc(offer.short);
    if (offer.price == null) return `<span class="miss">${short} —</span>`;
    return `<span class="${isBest(offer, product) ? "best" : ""}">${short} ${money(offer.price)}</span>`;
  }).join("");
  return `<a class="card" href="#product/${product.id}">
    <div class="section">${esc(product.section)}</div>
    <h2>${esc(product.name)}</h2>
    <p class="who">${esc(specs(product))}</p>
    <div class="mini">${cells}</div>
  </a>`;
}

function renderProduct(id) {
  destroyMap();
  const product = PRODUCTS.find((item) => item.id === id);
  if (!product) {
    app.innerHTML = `<div class="empty"><p>Такого товара нет в таблице.</p><a class="btn" href="#catalog">В каталог</a></div>`;
    return;
  }
  state.mapProduct = product.id;
  app.innerHTML = `
    <article class="product">
      <div>
        <p class="crumbs"><a href="#catalog">Каталог</a> / ${esc(product.section)}</p>
        <p class="kicker">Одна и та же позиция</p>
        <h1>${esc(product.name)}</h1>
        <div class="spec">
          <span>${esc(product.brand)}</span>
          <span>${esc(product.pack)}</span>
          ${product.fat ? `<span>${esc(product.fat)}</span>` : ""}
          <span>${esc(product.section)}</span>
        </div>
        <p>Рядом только совпадающие упаковки. Если сети нет в списке с ценой, этой позиции на полке мы не ставим.</p>
        <p class="save">${esc(savingsText(product))}</p>
        <p><a class="btn" href="#map/${product.id}">Где купить на карте</a></p>
      </div>
      <div class="stack">${priceRows(product, true)}</div>
    </article>
  `;
}

function renderMap(id) {
  if (id) state.mapProduct = id;
  const product = PRODUCTS.find((item) => item.id === state.mapProduct) || PRODUCTS[0];
  const districts = ["Все", ...new Set(STORES.map((store) => store.district))];
  app.innerHTML = `
    <section class="catalog-head">
      <div>
        <p class="kicker">Карта Пскова</p>
        <h1>Где лежит эта цена</h1>
      </div>
    </section>
    <div class="toolbar">
      <div class="filters">
        <select id="map-product" aria-label="Товар на карте">
          ${PRODUCTS.map((item) => `<option value="${item.id}" ${item.id === product.id ? "selected" : ""}>${esc(item.name)} — ${esc(item.brand)}, ${esc(item.pack)}</option>`).join("")}
        </select>
        ${districts.map((district) => `<button class="chip" type="button" data-district="${esc(district)}" aria-pressed="${state.district === district}">${esc(district)}</button>`).join("")}
      </div>
    </div>
    <div class="map-layout">
      <aside class="side">
        <p class="small muted" style="margin-top:0">${esc(specs(product))}</p>
        <p class="best-note" style="margin-top:0">${esc(savingsText(product))}</p>
        ${CHAINS.map((chain) => storeGroup(chain, product)).join("")}
        <p class="note">Точки одной сети делят городскую цену из таблицы. Зелёные — сеть с самой низкой ценой на этот товар.</p>
      </aside>
      <div id="map" role="region" aria-label="Карта магазинов"></div>
    </div>
  `;

  app.querySelector("#map-product").addEventListener("change", (event) => {
    location.hash = `#map/${event.target.value}`;
  });
  app.querySelectorAll("[data-district]").forEach((button) => {
    button.addEventListener("click", () => {
      state.district = button.dataset.district;
      renderMap(product.id);
    });
  });
  drawMap(product);
}

function storeGroup(chain, product) {
  const offer = offers(product).find((item) => item.id === chain.id);
  const stores = STORES.filter((store) => store.chain === chain.id && (state.district === "Все" || store.district === state.district));
  const price = offer.price == null ? "нет позиции" : `${money(offer.price)} ₽ · ${when(offer.date)}`;
  return `<h2 style="color:${isBest(offer, product) ? "var(--green)" : "inherit"}">${esc(chain.name)}</h2>
    <p class="small" style="margin:0 0 4px">${price}</p>
    ${stores.map((store) => `<div class="store-line"><i class="dot" style="background:${isBest(offer, product) ? "#0f7a45" : chain.color};margin-top:5px"></i><div><strong>${esc(store.address)}</strong><span class="muted">${esc(store.district)}</span></div></div>`).join("") || `<p class="note">В этом районе точек нет.</p>`}`;
}

function drawMap(product) {
  const node = document.querySelector("#map");
  if (typeof L === "undefined") {
    node.innerHTML = `<div class="empty">Карта не загрузилась. Список адресов слева всё равно на месте. Нужен интернет для тайлов OpenStreetMap.</div>`;
    return;
  }
  destroyMap();
  mapInstance = L.map(node, { scrollWheelZoom: true }).setView([57.819, 28.31], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(mapInstance);

  const bounds = [];
  STORES.forEach((store) => {
    if (state.district !== "Все" && store.district !== state.district) return;
    const chain = chainById(store.chain);
    const offer = offers(product).find((item) => item.id === store.chain);
    const best = isBest(offer, product);
    const label = offer.price == null ? "—" : `${Math.round(offer.price)}`;
    const icon = L.divIcon({
      className: "price-pin",
      html: `<div class="pin${best ? " best" : ""}${offer.price == null ? " miss" : ""}">${label} ₽</div>`,
      iconSize: [72, 26],
      iconAnchor: [36, 13],
    });
    const marker = L.marker([store.lat, store.lng], { icon }).addTo(mapInstance);
    const priceLine = offer.price == null ? "Этой позиции нет" : `${money(offer.price)} ₽, проверено ${when(offer.date)}`;
    marker.bindPopup(`<strong>${esc(chain.name)}</strong><br>${esc(store.address)}<br>${esc(store.district)}<br>${priceLine}`);
    bounds.push([store.lat, store.lng]);
  });
  if (bounds.length) mapInstance.fitBounds(bounds, { padding: [28, 28] });
  setTimeout(() => mapInstance.invalidateSize(), 60);
}

function route() {
  const raw = (location.hash || "#home").slice(1);
  const [view, id] = raw.split("/");
  const page = ["home", "catalog", "product", "map"].includes(view) ? view : "home";
  setNav(page === "product" ? "catalog" : page);
  if (page === "home") renderHome();
  else if (page === "catalog") renderCatalog();
  else if (page === "product") renderProduct(id);
  else renderMap(id);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", route);
route();
