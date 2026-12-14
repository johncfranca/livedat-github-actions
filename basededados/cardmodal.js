(function () {
  if (window.CardInfoModal) return;

  const isSubfolder = /\/(paginas|pages|views|src)\//i.test(window.location.pathname);
  const rootPrefix = isSubfolder ? "../" : "./";

  const DB_CANDIDATES = [
    `${rootPrefix}basededados/cartamestre.json`,
    "../basededados/cartamestre.json",
    "../../basededados/cartamestre.json",
    "./basededados/cartamestre.json"
  ];

  const IMG_DIRS = [
    `${rootPrefix}imagens/cartas`,
    "../imagens/cartas",
    "../../imagens/cartas",
    "./imagens/cartas"
  ];

  const STORAGE_ACCOUNT_PREFIX = "ygo_rh_account_data_";
  const STORAGE_SESSION_KEY = "ygo_rh_active_session";

  const GUARDIAN_STAR_MAP = {
    1: { name: "Marte", icon: "♂" },
    2: { name: "Júpiter", icon: "♃" },
    3: { name: "Saturno", icon: "♄" },
    4: { name: "Urano", icon: "♅" },
    5: { name: "Plutão", icon: "♇" },
    6: { name: "Netuno", icon: "♆" },
    7: { name: "Mercúrio", icon: "☿" },
    8: { name: "Sol", icon: "☀" },
    9: { name: "Lua", icon: "☽" },
    10: { name: "Vênus", icon: "♀" }
  };

  const ATTRIBUTE_MAP = {
    0: "LUZ",
    1: "TREVAS",
    2: "TERRA",
    3: "ÁGUA",
    4: "FOGO",
    5: "VENTO",
    6: "MAGIA/EQUIPAMENTO/RITUAL",
    7: "ARMADILHA",
    8: "DIVINO"
  };

  let cardsCache = null;
  let cardsById = new Map();
  let loadingPromise = null;

  function parseNum(val) {
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string") {
      const m = val.replace(/[^\d-]/g, "");
      if (m) return Number(m);
    }
    return null;
  }

  function getCardId(card) {
    if (!card) return null;
    if (typeof card === "number" || typeof card === "string") return parseNum(card);
    return parseNum(card.Id ?? card.id ?? card.CardId ?? card.card_id ?? null);
  }

  function getChestQuantity(cardId) {
    if (!cardId) return null;
    try {
      const rawSession = sessionStorage.getItem(STORAGE_SESSION_KEY) || localStorage.getItem(STORAGE_SESSION_KEY);
      const session = rawSession ? JSON.parse(rawSession) : null;
      const username = (session?.username || "admin").toLowerCase();
      const rawAcc = localStorage.getItem(STORAGE_ACCOUNT_PREFIX + username);
      if (!rawAcc) return null;
      const acc = JSON.parse(rawAcc);
      const q = Number(acc?.chest?.[cardId] ?? acc?.chest?.[String(cardId)] ?? 0);
      return q > 0 ? q : null;
    } catch {
      return null;
    }
  }

  async function ensureCardsLoaded() {
    if (cardsCache && cardsCache.length > 0) return cardsCache;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      for (const url of DB_CANDIDATES) {
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) continue;
          const data = await res.json();
          const arr = Array.isArray(data) ? data : (data?.cards || data?.cartas || []);
          if (Array.isArray(arr) && arr.length > 0) {
            cardsCache = arr;
            cardsById = new Map();
            arr.forEach((c) => {
              const id = getCardId(c);
              if (id !== null) cardsById.set(id, c);
            });
            return cardsCache;
          }
        } catch {}
      }
      return [];
    })();

    const result = await loadingPromise;
    loadingPromise = null;
    return result;
  }

  function injectStyles() {
    if (document.getElementById("ygo-cim-styles")) return;
    const style = document.createElement("style");
    style.id = "ygo-cim-styles";
    style.textContent = `
      .ygo-cim-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(3, 6, 12, 0.82);
        backdrop-filter: blur(6px);
        font-family: "Inter", "Segoe UI", system-ui, sans-serif;
      }
      .ygo-cim-backdrop.open {
        display: flex;
      }
      .ygo-cim-dialog {
        width: 100%;
        max-width: 780px;
        background: linear-gradient(180deg, rgba(16, 23, 35, 0.98) 0%, rgba(9, 13, 21, 0.99) 100%);
        border: 1px solid rgba(148, 163, 184, 0.24);
        border-radius: 10px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.88), 0 0 0 1px rgba(212, 175, 55, 0.14);
        overflow: hidden;
        color: #e2e8f0;
        animation: ygoCimPop 0.16s ease-out;
      }
      @keyframes ygoCimPop {
        from { opacity: 0; transform: scale(0.97) translateY(6px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .ygo-cim-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        background: rgba(11, 16, 26, 0.92);
        border-bottom: 1px solid rgba(148, 163, 184, 0.14);
      }
      .ygo-cim-title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        color: #f8fafc;
        letter-spacing: 0.02em;
      }
      .ygo-cim-close {
        width: 30px;
        height: 30px;
        border-radius: 6px;
        border: 1px solid rgba(148, 163, 184, 0.22);
        background: rgba(30, 41, 59, 0.65);
        color: #cbd5e1;
        font-size: 0.95rem;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: 0.15s ease;
      }
      .ygo-cim-close:hover {
        background: rgba(239, 68, 68, 0.22);
        border-color: rgba(248, 113, 113, 0.55);
        color: #fff;
      }
      .ygo-cim-body {
        display: grid;
        grid-template-columns: 235px minmax(0, 1fr);
        gap: 22px;
        padding: 20px;
        align-items: start;
      }
      .ygo-cim-art-box {
        width: 100%;
        aspect-ratio: 5 / 7.2;
        border-radius: 8px;
        overflow: hidden;
        background: #0b0f17;
        border: 1px solid rgba(212, 175, 55, 0.35);
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.65);
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ygo-cim-art-box img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .ygo-cim-art-fallback {
        padding: 12px;
        text-align: center;
        font-size: 0.8rem;
        color: #94a3b8;
      }
      .ygo-cim-details {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      .ygo-cim-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .ygo-cim-tag {
        padding: 3px 8px;
        border-radius: 4px;
        font-size: 0.68rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        background: rgba(30, 41, 59, 0.85);
        border: 1px solid rgba(148, 163, 184, 0.2);
        color: #cbd5e1;
      }
      .ygo-cim-tag.attr-dark { background: rgba(88, 28, 135, 0.35); border-color: rgba(192, 132, 252, 0.35); color: #e9d5ff; }
      .ygo-cim-tag.attr-light { background: rgba(161, 98, 7, 0.28); border-color: rgba(250, 204, 21, 0.4); color: #fef08a; }
      .ygo-cim-tag.rarity { background: rgba(126, 34, 206, 0.25); border-color: rgba(192, 132, 252, 0.45); color: #d8b4fe; }
      .ygo-cim-stars-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 0.82rem;
        color: #94a3b8;
      }
      .ygo-cim-stars {
        color: #f59e0b;
        letter-spacing: 1px;
        font-size: 0.86rem;
      }
      .ygo-cim-gs-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ygo-cim-gs-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 6px 10px;
        border-radius: 6px;
        background: rgba(15, 23, 42, 0.9);
        border: 1px solid rgba(148, 163, 184, 0.22);
        font-size: 0.72rem;
        line-height: 1.15;
      }
      .ygo-cim-gs-icon {
        font-size: 1rem;
        color: #e2e8f0;
      }
      .ygo-cim-gs-label {
        display: block;
        font-size: 0.58rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: #94a3b8;
        text-transform: uppercase;
      }
      .ygo-cim-gs-val {
        display: block;
        font-size: 0.76rem;
        font-weight: 700;
        color: #f87171;
      }
      .ygo-cim-desc {
        margin: 2px 0 4px;
        font-size: 0.88rem;
        line-height: 1.5;
        color: #cbd5e1;
        white-space: pre-line;
      }
      .ygo-cim-atkdef {
        display: flex;
        align-items: center;
        gap: 18px;
        padding-top: 4px;
        font-size: 0.82rem;
        font-weight: 800;
        letter-spacing: 0.06em;
        color: #94a3b8;
      }
      .ygo-cim-atkdef strong {
        font-size: 0.95rem;
        margin-left: 4px;
      }
      .ygo-cim-atk-val { color: #38bdf8; }
      .ygo-cim-def-val { color: #c084fc; }
      .ygo-cim-footer-badges {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding-top: 6px;
        border-top: 1px solid rgba(148, 163, 184, 0.12);
      }
      .ygo-cim-status-badge {
        padding: 4px 10px;
        border-radius: 4px;
        font-size: 0.68rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        background: rgba(15, 118, 110, 0.25);
        border: 1px solid rgba(45, 212, 191, 0.45);
        color: #5eead4;
      }
      .ygo-cim-qty-badge {
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 0.72rem;
        font-weight: 800;
        background: rgba(30, 41, 59, 0.9);
        border: 1px solid rgba(148, 163, 184, 0.28);
        color: #f8fafc;
      }
      @media (max-width: 680px) {
        .ygo-cim-body {
          grid-template-columns: 1fr;
          gap: 16px;
        }
        .ygo-cim-art-box {
          max-width: 190px;
          margin: 0 auto;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function injectModalDom() {
    if (document.getElementById("ygoCardInfoModal")) return;
    const backdrop = document.createElement("div");
    backdrop.id = "ygoCardInfoModal";
    backdrop.className = "ygo-cim-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.innerHTML = `
      <div class="ygo-cim-dialog" id="ygoCardInfoDialog">
        <div class="ygo-cim-header">
          <h2 class="ygo-cim-title" id="ygoCimTitle">Detalhes da Carta</h2>
          <button type="button" class="ygo-cim-close" id="ygoCimCloseBtn" aria-label="Fechar">✕</button>
        </div>
        <div class="ygo-cim-body">
          <div class="ygo-cim-art-box" id="ygoCimArtBox">
            <div class="ygo-cim-art-fallback" id="ygoCimArtFallback">Sem imagem</div>
          </div>
          <div class="ygo-cim-details">
            <div class="ygo-cim-tags" id="ygoCimTags"></div>
            <div class="ygo-cim-stars-row" id="ygoCimStarsRow"></div>
            <div class="ygo-cim-gs-row" id="ygoCimGsRow"></div>
            <p class="ygo-cim-desc" id="ygoCimDesc"></p>
            <div class="ygo-cim-atkdef" id="ygoCimAtkDef"></div>
            <div class="ygo-cim-footer-badges" id="ygoCimFooterBadges"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.getElementById("ygoCimCloseBtn").addEventListener("click", closeModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdrop.classList.contains("open")) {
        closeModal();
      }
    });
  }

  function closeModal() {
    const backdrop = document.getElementById("ygoCardInfoModal");
    if (backdrop) backdrop.classList.remove("open");
  }

  function setArtImage(card, fallbackTitle) {
    const box = document.getElementById("ygoCimArtBox");
    const fallback = document.getElementById("ygoCimArtFallback");
    if (!box) return;

    box.querySelectorAll("img").forEach((img) => img.remove());
    if (fallback) {
      fallback.style.display = "";
      fallback.textContent = fallbackTitle || "Sem imagem";
    }

    const id = getCardId(card);
    const cardCode = parseNum(card?.CardCode ?? card?.Password ?? card?.passcode ?? null);
    if (!id && !cardCode) return;

    const candidates = [];
    if (id) {
      const imageId = ({ 998: 723, 999: 724, 1000: 725 })[Number(id)] || Number(id);
      for (const dir of IMG_DIRS) {
        candidates.push(`${dir}/${imageId}.png`);
        candidates.push(`${dir}/${imageId}.jpg`);
        candidates.push(`${dir}/${imageId}.webp`);
      }
    }
    if (cardCode) {
      candidates.push(`https://images.ygoprodeck.com/images/cards/${cardCode}.jpg`);
    }

    const img = document.createElement("img");
    img.alt = fallbackTitle || "Carta";
    let idx = 0;

    const tryNext = () => {
      if (idx >= candidates.length) {
        img.remove();
        if (fallback) fallback.style.display = "";
        return;
      }
      img.src = candidates[idx++];
    };

    img.addEventListener("load", () => {
      if (fallback) fallback.style.display = "none";
    });
    img.addEventListener("error", tryNext);
    box.prepend(img);
    tryNext();
  }

  function renderCardDetails(rawCard, opts = {}) {
    const card = rawCard || {};
    const id = getCardId(card);
    const ptName = card.NamePt || card.NomePt || card.nome_pt || null;
    const enName = card.Name || card.name || card.Nome || `Carta #${id ?? ""}`;
    const displayTitle = ptName && ptName !== enName ? `${ptName} (${enName})` : enName;

    document.getElementById("ygoCimTitle").textContent = displayTitle;
    setArtImage(card, enName);

    const typeNum = parseNum(card.Type ?? card.type);
    const isSpell = typeNum === 20 || /magic|spell|mágica/i.test(String(card.CardType || ""));
    const isTrap = typeNum === 21 || /trap|armadilha/i.test(String(card.CardType || ""));
    const isMonster = !isSpell && !isTrap;

    const attrNum = parseNum(card.Attribute ?? card.attribute);
    const attrLabel = (card.AttributeName || ATTRIBUTE_MAP[attrNum] || (isMonster ? "TREVAS" : "")).toUpperCase();
    const subtypeLabel = (typeNum === 24 ? "BESTA DIVINA" : (card.Race || card.MonsterType || card.SubType || (isMonster ? "GUERREIRO" : isSpell ? "MAGIA" : "ARMADILHA"))).toUpperCase();
    const rarityLabel = (card.Rarity || card.rarity || "SECRETA").toUpperCase();

    const tagsEl = document.getElementById("ygoCimTags");
    const tags = [
      `<span class="ygo-cim-tag">${isMonster ? "MONSTRO" : isSpell ? "MÁGICA" : "ARMADILHA"}</span>`
    ];
    if (isMonster && attrLabel) {
      const attrClass = attrLabel === "TREVAS" ? "attr-dark" : attrLabel === "LUZ" ? "attr-light" : "";
      tags.push(`<span class="ygo-cim-tag ${attrClass}">${attrLabel}</span>`);
    }
    if (subtypeLabel) {
      tags.push(`<span class="ygo-cim-tag">${subtypeLabel}</span>`);
    }
    tags.push(`<span class="ygo-cim-tag rarity">${rarityLabel}</span>`);
    tagsEl.innerHTML = tags.join("");

    const starsRow = document.getElementById("ygoCimStarsRow");
    const gsRow = document.getElementById("ygoCimGsRow");

    if (isMonster) {
      const level = Math.max(1, Math.min(12, parseNum(card.Level ?? card.Stars ?? card.level) || 4));
      starsRow.style.display = "flex";
      starsRow.innerHTML = `<span class="ygo-cim-stars">${"★".repeat(level)}</span><span>Nível ${level}</span>`;

      const gsList = [];
      const gsA = parseNum(card.GuardianStarA ?? card.gsA);
      const gsB = parseNum(card.GuardianStarB ?? card.gsB);
      [gsA, gsB].forEach((gsCode) => {
        if (gsCode && GUARDIAN_STAR_MAP[gsCode]) {
          const info = GUARDIAN_STAR_MAP[gsCode];
          gsList.push(`
            <div class="ygo-cim-gs-pill">
              <span class="ygo-cim-gs-icon">${info.icon}</span>
              <div>
                <span class="ygo-cim-gs-label">GUARDIAN STAR</span>
                <span class="ygo-cim-gs-val">${info.name}</span>
              </div>
            </div>
          `);
        }
      });
      gsRow.style.display = gsList.length ? "flex" : "none";
      gsRow.innerHTML = gsList.join("");
    } else {
      starsRow.style.display = "none";
      gsRow.style.display = "none";
    }

    const descText = String(
      card.DescriptionPt || card.Descricao || card.Description || card.description || "Sem descrição disponível."
    ).replace(/\r\n/g, "\n").trim();
    document.getElementById("ygoCimDesc").textContent = descText;

    const atkDefEl = document.getElementById("ygoCimAtkDef");
    if (isMonster) {
      const atk = parseNum(card.Attack ?? card.Atk ?? card.atk) ?? 0;
      const def = parseNum(card.Defense ?? card.Def ?? card.def) ?? 0;
      atkDefEl.style.display = "flex";
      atkDefEl.innerHTML = `
        <span>ATK <strong class="ygo-cim-atk-val">${atk}</strong></span>
        <span>DEF <strong class="ygo-cim-def-val">${def}</strong></span>
      `;
    } else {
      atkDefEl.style.display = "none";
    }

    const footerEl = document.getElementById("ygoCimFooterBadges");
    const statusLabel = (opts.statusLabel || "ILIMITADA").toUpperCase();
    const qty = opts.qty ?? getChestQuantity(id);
    const qtyHtml = qty ? `<span class="ygo-cim-qty-badge">x${qty}</span>` : "";
    footerEl.innerHTML = `
      <span class="ygo-cim-status-badge">${statusLabel}</span>
      ${qtyHtml}
    `;
  }

  async function openModal(cardOrId, opts = {}) {
    injectStyles();
    injectModalDom();
    await ensureCardsLoaded();

    let cardObj = null;
    if (cardOrId && typeof cardOrId === "object") {
      const id = getCardId(cardOrId);
      cardObj = (id !== null && cardsById.get(id)) ? { ...cardsById.get(id), ...cardOrId } : cardOrId;
    } else {
      const id = parseNum(cardOrId);
      cardObj = id !== null ? cardsById.get(id) : null;
    }

    if (!cardObj) {
      cardObj = { Id: cardOrId, Name: `Carta #${cardOrId ?? ""}`, Description: "Carta não encontrada no catálogo." };
    }

    renderCardDetails(cardObj, opts);
    document.getElementById("ygoCardInfoModal").classList.add("open");
  }

  // Abre automaticamente ao clicar com botão direito em elementos com data-card-id ou data-id
  document.addEventListener("contextmenu", (e) => {
    const target = e.target.closest("[data-card-id], [data-id]");
    if (!target) return;
    const rawId = target.getAttribute("data-card-id") || target.getAttribute("data-id");
    const idNum = parseNum(rawId);
    if (!idNum) return;

    e.preventDefault();
    const qtyAttr = parseNum(target.getAttribute("data-qty"));
    openModal(idNum, qtyAttr ? { qty: qtyAttr } : {});
  });

  window.CardInfoModal = {
    open: openModal,
    close: closeModal,
    ensureLoaded: ensureCardsLoaded
  };

  // Alias global para facilitar chamada de botões "Informações"
  window.abrirInfoCarta = function (cardOrId, opts = {}) {
    return openModal(cardOrId, opts);
  };
})();