(function (global) {
  "use strict";
  const BASE_URL = new URL("./", document.currentScript.src);
  let pending = null;
  let cached = null;

  async function load() {
    if (cached) return cached;
    if (pending) return pending;
    pending = (async () => {
      const files = {
        cards: "cartamestre.json",
        fusions: "fusoesmestre.json",
        rituals: "rituaismestre.json",
        effects: "efeitosmestre.json",
        catalog: "atributosguardiansetipos.json",
        banlist: "banlistmestre.json"
      };
      const entries = await Promise.all(Object.entries(files).map(async ([key, file]) => {
        const response = await fetch(new URL(file, BASE_URL), { cache: "no-store" });
        if (!response.ok) throw new Error("Falha ao carregar " + file + " (" + response.status + ").");
        return [key, await response.json()];
      }));
      const data = Object.fromEntries(entries);
      const cards = Array.isArray(data.cards) ? data.cards : (data.cards?.cards || []);
      if (!cards.length) throw new Error("cartamestre.json não contém cartas.");
      const fusionsByResult = new Map();
      for (const fusion of (Array.isArray(data.fusions) ? data.fusions : [])) {
        const id = Number(fusion._result);
        if (!Number.isFinite(id)) continue;
        if (!fusionsByResult.has(id)) fusionsByResult.set(id, []);
        fusionsByResult.get(id).push({
          _card1: Number(fusion._card1),
          _card2: Number(fusion._card2),
          _result: id
        });
      }
      const ritualsByCard = new Map();
      for (const ritual of (Array.isArray(data.rituals) ? data.rituals : [])) {
        const id = Number(ritual.RitualCard);
        if (!Number.isFinite(id)) continue;
        if (!ritualsByCard.has(id)) ritualsByCard.set(id, []);
        ritualsByCard.get(id).push(ritual);
      }
      data.cards = cards.map(card => ({
        ...card,
        Fusions: fusionsByResult.get(Number(card.Id)) || [],
        Ritual: ritualsByCard.get(Number(card.Id)) || null
      }));
      cached = data;
      global.RARE_HUNTER_CATALOG = data.catalog;
      global.RARE_HUNTER_EFFECTS = data.effects;
      return cached;
    })().catch(error => {
      pending = null;
      throw error;
    });
    return pending;
  }

  function normalizeCardText(value) {
    return String(value ?? "")
      .replace(/\\\\r\\\\n/g, "\\n")
      .replace(/\\\\n/g, "\\n")
      .replace(/\\\\r/g, "\\n")
      .replace(/\\r\\n?/g, "\\n")
      .trim();
  }

  function getCardDescriptionInfo(card) {
    const id = Number(card?.Id ?? card?.id ?? card?.CardId ?? card?.card_id);
    const effectEntry = Number.isFinite(id) ? (cached?.effects?.[String(id)] ?? cached?.effects?.[id]) : null;
    const override = normalizeCardText(effectEntry?.descriptionOverride);
    if (override) return { label: "EFEITO:", text: override };
    return {
      label: "DESCRIÇÃO:",
      text: normalizeCardText(card?.DescriptionPt ?? card?.Descricao ?? card?.Description ?? card?.description ?? "Sem descrição cadastrada.")
    };
  }

  function getCardDescription(card) {
    return getCardDescriptionInfo(card).text;
  }

  global.RareHunterMestres = { load, getCardDescription, getCardDescriptionInfo, clearCache: () => { cached = null; pending = null; } };
})(window);
