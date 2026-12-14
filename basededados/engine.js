(function (global) {
  "use strict";

  const MAX_HAND_SIZE = 5;
  const MAX_FUSION_CARDS = 5;

  const FALLBACK_CARDS = [
    { Id: 1, Name: "Blue-Eyes White Dragon", Type: 0, Attribute: 5, Level: 8, Attack: 3000, Defense: 2500, Fusions: [] },
    { Id: 2, Name: "Mystical Elf", Type: 1, Attribute: 5, Level: 4, Attack: 800, Defense: 2000, Fusions: [] },
    { Id: 3, Name: "Hitotsu-me Giant", Type: 4, Attribute: 4, Level: 4, Attack: 1200, Defense: 1000, Fusions: [] },
    { Id: 661, Name: "Crush Card", Type: 20, Attribute: 6, Level: 0, Attack: 0, Defense: 0, Fusions: [] },
    { Id: 682, Name: "Eatgaboon", Type: 21, Attribute: 7, Level: 0, Attack: 0, Defense: 0, Fusions: [] },
    { Id: 713, Name: "Meteor B. Dragon", Type: 0, Attribute: 4, Level: 8, Attack: 3500, Defense: 2000, Fusions: [] }
  ];

  const PLAYER_MON_ZONES = ["player-m-1", "player-m-2", "player-m-3", "player-m-4", "player-m-5"];
  const PLAYER_ST_ZONES = ["player-st-1", "player-st-2", "player-st-3", "player-st-4", "player-st-5"];
  const ENEMY_MON_ZONES = ["enemy-m-1", "enemy-m-2", "enemy-m-3", "enemy-m-4", "enemy-m-5"];

  const NUMERIC_TYPE_MAP = {
    0: "Dragon", 1: "Spellcaster", 2: "Zombie", 3: "Warrior",
    4: "Beast-Warrior", 5: "Beast", 6: "Winged Beast", 7: "Fiend",
    8: "Insect", 9: "Dinosaur", 10: "Reptile", 11: "Fish",
    12: "Sea Serpent", 13: "Machine", 14: "Thunder", 15: "Aqua",
    16: "Pyro", 17: "Rock", 18: "Plant", 19: "Fairy",
    20: "Magic", 21: "Trap", 22: "Ritual", 23: "Equip",
    24: "Besta Divina"
  };

  const NUMERIC_ATTRIBUTE_MAP = {
    0: "Light",
    1: "Dark",
    2: "Earth",
    3: "Water",
    4: "Fire",
    5: "Wind",
    6: "Magic/Equip/Ritual",
    7: "Trap",
    8: "Divine"
  };

  const MAGIC_TYPE_IDS = new Set([20]);
  const TRAP_TYPE_IDS = new Set([21]);
  const RITUAL_TYPE_IDS = new Set([22]);
  const EQUIP_TYPE_IDS = new Set([23]);
  const EQUIP_BONUS = 500;
  const EQUIP_COMPATIBILITY = new Map([
    [301, new Set([12, 15, 26, 27, 29, 33, 38, 41, 43, 64, 66, 78, 92, 93, 100, 110, 118, 120, 131, 133, 138, 147, 151, 156, 160, 161, 165, 166, 172, 185, 196, 199, 212, 224, 231, 235, 250, 252, 256, 262, 265, 266, 286, 290, 291, 293, 299, 352, 354, 362, 389, 399, 434, 456, 479, 502, 511, 553, 572, 601, 609, 701, 704])],
    [315, new Set([1, 4, 7, 10, 11, 31, 32, 37, 39, 46, 47, 51, 68, 69, 73, 76, 77, 79, 80, 81, 82, 87, 94, 97, 105, 122, 138, 168, 188, 200, 217, 222, 223, 294, 296, 298, 300, 353, 357, 358, 360, 380, 382, 383, 386, 409, 424, 425, 426, 427, 442, 443, 447, 448, 472, 497, 500, 502, 508, 509, 545, 552, 555, 561, 566, 568, 570, 571, 573, 603, 613, 705, 706, 711, 712, 713])]
  ]);

  let cardsById = new Map();
  let fusionLookup = new Map();

  function toFiniteNumber(v) {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "") {
      const n = Number(v.trim());
      if (Number.isFinite(n)) return n;
    }
    return null;
  }

  function makePairKey(idA, idB) {
    const a = Number(idA);
    const b = Number(idB);
    return a < b ? `${a}:${b}` : `${b}:${a}`;
  }

  function rebuildCardIndexes(cardList) {
    cardsById = new Map();
    fusionLookup = new Map();

    for (const card of cardList) {
      const id = toFiniteNumber(card?.Id ?? card?.id);
      if (!card || id === null) continue;
      cardsById.set(id, card);
    }

    for (const card of cardList) {
      if (!card || !Array.isArray(card.Fusions)) continue;
      for (const f of card.Fusions) {
        if (!f || typeof f !== "object") continue;
        const c1 = toFiniteNumber(f._card1 ?? f.card1 ?? f.Card1 ?? f.a);
        const c2 = toFiniteNumber(f._card2 ?? f.card2 ?? f.Card2 ?? f.b);
        const res = toFiniteNumber(f._result ?? f.result ?? f.Result ?? card.Id);
        if (c1 !== null && c2 !== null && res !== null) {
          fusionLookup.set(makePairKey(c1, c2), res);
        }
      }
    }
  }

  function normalizeTypeLabel(card) {
    const raw = card?.Type ?? card?.CardType ?? card?.type;
    const num = toFiniteNumber(raw);
    if (num !== null) return NUMERIC_TYPE_MAP[num] || `Tipo ${num}`;
    return String(raw || "");
  }

  function normalizeAttributeLabel(card) {
    const raw = card?.Attribute ?? card?.attribute;
    const num = toFiniteNumber(raw);
    if (num !== null) return NUMERIC_ATTRIBUTE_MAP[num] || `Atributo ${num}`;
    return String(raw || "");
  }

  function getCardKind(card) {
    if (!card || typeof card !== "object") return "MONSTER";

    const numType = toFiniteNumber(card.Type ?? card.CardType ?? card.type);
    if (numType !== null) {
      if (TRAP_TYPE_IDS.has(numType)) return "TRAP";
      if (MAGIC_TYPE_IDS.has(numType)) return "MAGIC";
      if (RITUAL_TYPE_IDS.has(numType)) return "RITUAL";
      if (EQUIP_TYPE_IDS.has(numType)) return "EQUIP";
      return "MONSTER";
    }

    const rawType = normalizeTypeLabel(card).toLowerCase().trim();
    const rawCat = String(card.Category || card.category || "").toLowerCase().trim();
    const combined = `${rawType} ${rawCat}`;

    if (combined.includes("trap") || combined.includes("armadilha")) return "TRAP";
    if (/\b(equip|equipment|equipamento)\b/.test(combined)) return "EQUIP";
    if (/\b(spell|magic|magia|field|ritual)\b/.test(combined)) return "MAGIC";
    return "MONSTER";
  }

  function getCardAtk(card) {
    return toFiniteNumber(card?.Attack ?? card?.atk ?? card?.Atk) ?? 0;
  }

  function getCardDef(card) {
    return toFiniteNumber(card?.Defense ?? card?.def ?? card?.Def) ?? 0;
  }

  function getEquipmentCompatibility(equipCardOrId, monsterCardOrId) {
    const equipId = typeof equipCardOrId === "object"
      ? toFiniteNumber(equipCardOrId?.Id ?? equipCardOrId?.id)
      : toFiniteNumber(equipCardOrId);
    const monster = typeof monsterCardOrId === "object"
      ? monsterCardOrId
      : cardsById.get(toFiniteNumber(monsterCardOrId));
    const monsterId = toFiniteNumber(monster?.Id ?? monster?.id ?? monsterCardOrId);
    if (equipId === null || monsterId === null || !monster) return false;

    const entry = cardEffects[String(equipId)];
    const effect = Array.isArray(entry?.effects)
      ? entry.effects.find((item) => item?.trigger === "on_equip")
      : null;
    if (!effect) return EQUIP_COMPATIBILITY.get(equipId)?.has(monsterId) ?? false;

    const condition = effect.condition || {};
    if (condition.anyMonster === true) return true;
    if (Array.isArray(condition.monsterIds) && condition.monsterIds.includes(monsterId)) return true;

    const type = toFiniteNumber(monster.Type ?? monster.CardType ?? monster.type);
    const attribute = toFiniteNumber(monster.Attribute ?? monster.attribute);
    if (Array.isArray(condition.excludeAttributes) && condition.excludeAttributes.includes(attribute)) return false;
    const hasTypeRule = Array.isArray(condition.types) && condition.types.length > 0;
    const hasAttributeRule = Array.isArray(condition.attributes) && condition.attributes.length > 0;
    const typeMatch = hasTypeRule && condition.types.includes(type);
    const attributeMatch = hasAttributeRule && condition.attributes.includes(attribute);

    if (condition.matchAny === true) {
      return (hasTypeRule && typeMatch) || (hasAttributeRule && attributeMatch);
    }
    if (hasTypeRule && hasAttributeRule) return typeMatch && attributeMatch;
    if (hasTypeRule) return typeMatch;
    if (hasAttributeRule) return attributeMatch;
    return EQUIP_COMPATIBILITY.get(equipId)?.has(monsterId) ?? false;
  }

  function isSupportedEquipment(card) {
    const id = toFiniteNumber(card?.Id ?? card?.id);
    const entry = id === null ? null : cardEffects[String(id)];
    return Boolean(id !== null && (EQUIP_COMPATIBILITY.has(id) ||
      (Array.isArray(entry?.effects) && entry.effects.some((effect) => effect?.trigger === "on_equip"))));
  }

  function safeParse(raw) {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function loadProfiles() {
    const defaults = {
      account: { name: "[CBK] JOHN", level: 19, hp: 8000, avatar: "" },
      opponent: { name: "[CDZ] OPONENTE", level: 7, hp: 8000, avatar: "" }
    };

    const storageSources = [
      global.DUEL_PROFILES,
      safeParse(sessionStorage.getItem("ygo_fm_duel_profiles")),
      safeParse(localStorage.getItem("ygo_fm_duel_profiles")),
      safeParse(sessionStorage.getItem("account_profile")) ? { account: safeParse(sessionStorage.getItem("account_profile")) } : null,
      safeParse(localStorage.getItem("account_profile")) ? { account: safeParse(localStorage.getItem("account_profile")) } : null,
      safeParse(sessionStorage.getItem("opponent_profile")) ? { opponent: safeParse(sessionStorage.getItem("opponent_profile")) } : null,
      safeParse(localStorage.getItem("opponent_profile")) ? { opponent: safeParse(localStorage.getItem("opponent_profile")) } : null
    ];

    let account = { ...defaults.account };
    let opponent = { ...defaults.opponent };

    for (const src of storageSources) {
      if (!src || typeof src !== "object") continue;
      if (src.account && typeof src.account === "object") {
        account = {
          name: src.account.name || src.account.displayName || account.name,
          level: toFiniteNumber(src.account.level) ?? account.level,
          hp: toFiniteNumber(src.account.hp ?? src.account.lp) ?? account.hp,
          avatar: src.account.avatar || src.account.photo || account.avatar
        };
      }
      if (src.opponent && typeof src.opponent === "object") {
        opponent = {
          name: src.opponent.name || src.opponent.displayName || opponent.name,
          level: toFiniteNumber(src.opponent.level) ?? opponent.level,
          hp: toFiniteNumber(src.opponent.hp ?? src.opponent.lp) ?? opponent.hp,
          avatar: src.opponent.avatar || src.opponent.photo || opponent.avatar
        };
      }
    }

    const params = new URLSearchParams(global.location.search);
    if (params.get("playerName")) account.name = params.get("playerName");
    if (params.get("playerLv")) account.level = toFiniteNumber(params.get("playerLv")) ?? account.level;
    if (params.get("playerAvatar")) account.avatar = params.get("playerAvatar");
    if (params.get("enemyName")) opponent.name = params.get("enemyName");
    if (params.get("enemyLv")) opponent.level = toFiniteNumber(params.get("enemyLv")) ?? opponent.level;
    if (params.get("enemyAvatar")) opponent.avatar = params.get("enemyAvatar");

    return { account, opponent };
  }

  const profiles = loadProfiles();

  const state = {
    cards: [...FALLBACK_CARDS],
    deck: [],
    hand: [],
    enemyHand: 5,
    enemyDeck: 30,
    enemyGy: [],
    playerGy: [],
    field: {},
    selectedHand: null,
    pendingPlacement: null,
    fusionModeActive: false,
    fusionSelection: [],
    fusionChainIdx: null,
    fusionStepCount: 0,
    selectedAttackerZone: null,
    playedCardThisTurn: false,
    turn: 1,
    activeSide: "player",
    duelEnded: false,
    winner: null,
    playerMaxLp: profiles.account.hp || 8000,
    playerLp: profiles.account.hp || 8000,
    enemyMaxLp: profiles.opponent.hp || 8000,
    enemyLp: profiles.opponent.hp || 8000,
    lpFeedback: null,
    animFeedback: null,
    lastEvent: { type: "info", message: "Turno 1 (Jogador): jogue 1 carta da mão para poder passar o turno." }
  };

  rebuildCardIndexes(state.cards);

  let lpSeq = 1;
  let animSeq = 1;

  function setEvent(type, message) {
    state.lastEvent = { type, message };
    return state.lastEvent;
  }

  function pushAnimFeedback(payload) {
    state.animFeedback = { ...payload, seq: animSeq++ };
  }

  function sendToGraveyard(side, card) {
    if (!card) return;
    if (side === "enemy") state.enemyGy.push(card);
    else state.playerGy.push(card);
  }

  function pushLpFeedback(target, delta) {
    const num = Number(delta || 0);
    if (!num) return;
    state.lpFeedback = { target, delta: num, kind: num < 0 ? "damage" : "heal", seq: lpSeq++ };
  }

  function applyLpChange(target, rawDelta) {
    const delta = Number(rawDelta || 0);
    if (!delta) return;
    if (target === "player") {
      const next = Math.max(0, Math.min(state.playerMaxLp, state.playerLp + delta));
      const actual = next - state.playerLp;
      state.playerLp = next;
      if (actual !== 0) pushLpFeedback("player", actual);
    } else if (target === "enemy") {
      const next = Math.max(0, Math.min(state.enemyMaxLp, state.enemyLp + delta));
      const actual = next - state.enemyLp;
      state.enemyLp = next;
      if (actual !== 0) pushLpFeedback("enemy", actual);
    }
  }

  function getEnemyMonsters() {
    return ENEMY_MON_ZONES.filter((z) => Boolean(state.field[z]));
  }

  function getPlayerMonsters() {
    return PLAYER_MON_ZONES.filter((z) => Boolean(state.field[z]));
  }

  function hasFreePlayerMonsterZone() {
    return PLAYER_MON_ZONES.some((z) => !state.field[z]);
  }

  function hasFreePlayerStZone() {
    return PLAYER_ST_ZONES.some((z) => !state.field[z]);
  }

  function hasAnyLegalHandPlay() {
    const freeMon = hasFreePlayerMonsterZone();
    const freeSt = hasFreePlayerStZone();
    const hasPlayerMonster = getPlayerMonsters().length > 0;
    return state.hand.some((card) => {
      const kind = getCardKind(card);
      if (kind === "MONSTER") return freeMon;
      if (kind === "EQUIP") return hasPlayerMonster && isSupportedEquipment(card);
      return freeSt;
    });
  }

  function destroyCardAt(zone) {
    const unit = state.field[zone];
    if (!unit) return;
    sendToGraveyard(zone.startsWith("player-") ? "player" : "enemy", unit.card);
    delete state.field[zone];
    recalculateAllMonsterStats();
  }

  const PLAYER_TRAP_RULES = {
    681: { maxAtk: 500 }, 682: { maxAtk: 1000 }, 683: { maxAtk: 1500 },
    684: { maxAtk: 2000 }, 685: { maxAtk: 3000 }
  };

  function getArmedPlayerTrapIds() {
    return PLAYER_ST_ZONES.filter((zone) => {
      const unit = state.field[zone];
      return unit?.card && unit.faceDown && Number(unit.summonedTurn) < Number(state.turn);
    }).map((zone) => ({
      zone, unit: state.field[zone],
      id: toFiniteNumber(state.field[zone].card.Id ?? state.field[zone].card.id)
    }));
  }

  function activatePlayerTrap(zone, enemyZone, message) {
    const trapUnit = state.field[zone];
    if (!trapUnit?.card) return false;
    const trapCard = trapUnit.card;
    delete state.field[zone];
    sendToGraveyard("player", trapCard);
    pushAnimFeedback({ kind: "trap-activated", trapCard, targetCard: state.field[enemyZone]?.card || null, targetZone: enemyZone });
    setEvent("trap-activated", message || (trapCard.Name + " foi ativada!"));
    return true;
  }

  function resolvePlayerTrapOnEnemySummon(enemyZone) {
    const enemy = state.field[enemyZone];
    if (!enemy?.card) return false;
    const atk = getCardAtk(enemy.card);
    for (const trap of getArmedPlayerTrapIds()) {
      const rule = PLAYER_TRAP_RULES[trap.id];
      if (!rule || atk > rule.maxAtk) continue;
      const enemyName = enemy.card.Name;
      activatePlayerTrap(trap.zone, enemyZone, trap.unit.card.Name + " ativou e destruiu " + enemyName + " (" + atk + " ATK).");
      destroyCardAt(enemyZone);
      return true;
    }
    return false;
  }

  function resolvePlayerTrapOnEnemyAttack(enemyZone) {
    const enemy = state.field[enemyZone];
    if (!enemy?.card) return false;
    const trap = getArmedPlayerTrapIds().find((item) => item.id === 686);
    if (!trap) return false;
    const trapName = trap.unit.card.Name;
    activatePlayerTrap(trap.zone, enemyZone,
      trap.id === 686
        ? trapName + " ativou e destruiu o monstro atacante " + enemy.card.Name + "."
        : trapName + " foi revelada; nenhum efeito foi aplicado.");
    if (trap.id === 686) {
      destroyCardAt(enemyZone);
      return true;
    }
    return false;
  }

  function checkVictory() {
    if (state.duelEnded) return true;
    if (state.enemyLp <= 0) {
      state.enemyLp = 0;
      state.duelEnded = true;
      state.winner = "player";
      setEvent("victory", `Vitória! LP de ${profiles.opponent.name} zerou. Retornando ao Home...`);
      return true;
    }
    if (state.playerLp <= 0) {
      state.playerLp = 0;
      state.duelEnded = true;
      state.winner = "enemy";
      setEvent("defeat", `Derrota! Seu LP zerou. Retornando ao Home...`);
      return true;
    }
    return false;
  }

  function refreshProfiles() {
    const updated = loadProfiles();
    profiles.account = updated.account;
    profiles.opponent = updated.opponent;
    state.playerMaxLp = profiles.account.hp || 8000;
    state.enemyMaxLp = profiles.opponent.hp || 8000;
    return profiles;
  }

  function setCards(cardList) {
    if (Array.isArray(cardList) && cardList.length) {
      state.cards = cardList;
      rebuildCardIndexes(cardList);
    }
  }

  function drawCard({ silent = false } = {}) {
    if (state.duelEnded) return null;
    if (state.hand.length >= MAX_HAND_SIZE) {
      if (!silent) setEvent("warn", `Limite máximo de ${MAX_HAND_SIZE} cartas na mão atingido.`);
      return null;
    }
    if (!state.deck.length) {
      const pool = state.cards.length ? state.cards : FALLBACK_CARDS;
      state.deck = [...pool].sort(() => Math.random() - 0.5);
    }
    const next = state.deck.pop() || null;
    if (next) {
      state.hand.push(next);
      if (!silent) setEvent("draw", `Você comprou: ${next.Name}.`);
    }
    return next;
  }

  function refillHandUpToMax() {
    let drawnCount = 0;
    while (!state.duelEnded && state.hand.length < MAX_HAND_SIZE) {
      const drawn = drawCard({ silent: true });
      if (!drawn) break;
      drawnCount += 1;
    }
    return drawnCount;
  }

  function findPairFusionResult(cardA, cardB) {
    if (!cardA || !cardB) return null;
    const idA = toFiniteNumber(cardA.Id ?? cardA.id);
    const idB = toFiniteNumber(cardB.Id ?? cardB.id);
    if (idA === null || idB === null) return null;
    const resultId = fusionLookup.get(makePairKey(idA, idB));
    if (resultId === undefined) return null;
    return cardsById.get(resultId) || null;
  }

  function getFusionSelectionEntries() {
    if (!Array.isArray(state.fusionSelection)) state.fusionSelection = [];
    state.fusionSelection = state.fusionSelection.filter(
      (idx) => typeof idx === "number" && idx >= 0 && idx < state.hand.length
    );
    return state.fusionSelection.map((idx, order) => ({
      idx,
      order: order + 1,
      card: state.hand[idx]
    }));
  }

  function resolveFusionSelection(entries) {
    if (!Array.isArray(entries) || entries.length < 2) {
      return {
        matched: false,
        resultCard: null,
        usedIndices: [],
        consumedEntries: [],
        survivorEntry: null,
        survivorGenerated: false,
        steps: []
      };
    }

    // Resolve os materiais na ordem de seleção, preservando as fusões cadastradas.
    // Quando não existe fusão, MONSTRO tem prioridade sobre Magia/Armadilha/Ritual/Equipamento:
    // a carta não-monstro vai ao GY e o monstro continua na sequência.
    let current = entries[0];
    const consumedEntries = [];
    const generatedDiscardCards = [];
    const steps = [];
    let matchedAny = false;

    for (let i = 1; i < entries.length; i++) {
      const next = entries[i];
      const fusionResult = findPairFusionResult(current.card, next.card);

      if (fusionResult) {
        steps.push({
          kind: "fusion",
          materials: [current.card, next.card],
          resultCard: fusionResult
        });
        if (!current.generated) consumedEntries.push(current);
        consumedEntries.push(next);
        current = { idx: null, card: fusionResult, generated: true };
        matchedAny = true;
      } else {
        const currentIsMonster = getCardKind(current.card) === "MONSTER";
        const nextIsMonster = getCardKind(next.card) === "MONSTER";
        let discarded = current;
        let survivor = next;

        if (currentIsMonster && !nextIsMonster) {
          discarded = next;
          survivor = current;
        }

        steps.push({
          kind: "discard",
          discarded: discarded.card,
          survivor: survivor.card
        });

        if (discarded.generated) {
          generatedDiscardCards.push(discarded.card);
        } else {
          consumedEntries.push(discarded);
        }
        current = survivor;
      }
    }

    return {
      matched: matchedAny,
      resultCard: current.card,
      usedIndices: consumedEntries.map((entry) => entry.idx),
      consumedEntries,
      generatedDiscardCards,
      survivorEntry: current.generated ? null : current,
      survivorGenerated: Boolean(current.generated),
      steps
    };
  }
  function finishFusionMode() {
    state.fusionModeActive = false;
    state.fusionSelection = [];
    state.fusionChainIdx = null;
    state.fusionStepCount = 0;
  }

  function rejectInvalidFusion() {
    const names = getFusionSelectionEntries().map((e) => e.card.Name).join(" + ");
    finishFusionMode();
    state.selectedHand = null;
    state.pendingPlacement = null;

    pushAnimFeedback({ kind: "fusion-invalid", materials: [] });
    setEvent("fusion-invalid", `Fusão cancelada (${names}).`);
    return false;
  }

  function toggleFusionCard(handIdx) {
    if (state.duelEnded) return false;
    if (handIdx < 0 || handIdx >= state.hand.length) return false;

    if (!Array.isArray(state.fusionSelection)) state.fusionSelection = [];
    state.fusionModeActive = true;
    state.selectedAttackerZone = null;
    state.pendingPlacement = null;

    const existingPos = state.fusionSelection.indexOf(handIdx);
    if (existingPos !== -1) {
      const removedCard = state.hand[handIdx];
      state.fusionSelection.splice(existingPos, 1);
      state.fusionStepCount = state.fusionSelection.length;
      state.fusionChainIdx = state.fusionSelection[state.fusionSelection.length - 1] ?? null;
      state.selectedHand = state.fusionChainIdx;

      if (state.fusionSelection.length === 0) {
        finishFusionMode();
        pushAnimFeedback({ kind: "fusion-stage-update", action: "clear", card: removedCard, cards: [], step: 0 });
        setEvent("fusion", "Seleção de fusão limpa; cartas retornaram à mão.");
      } else {
        const currentCards = getFusionSelectionEntries().map((e) => e.card);
        pushAnimFeedback({ kind: "fusion-stage-update", action: "remove", card: removedCard, cards: currentCards, step: currentCards.length });
        setEvent("fusion", `Materiais (${currentCards.length}/${MAX_FUSION_CARDS}): ${currentCards.map((c) => c.Name).join(" + ")}.`);
      }
      return true;
    }

    if (state.fusionSelection.length >= MAX_FUSION_CARDS) {
      setEvent("warn", `Você pode selecionar no máximo ${MAX_FUSION_CARDS} cartas para fusão.`);
      return false;
    }

    const addedCard = state.hand[handIdx];
    state.fusionSelection.push(handIdx);
    state.fusionStepCount = state.fusionSelection.length;
    state.fusionChainIdx = handIdx;
    state.selectedHand = handIdx;

    const currentCards = getFusionSelectionEntries().map((e) => e.card);
    pushAnimFeedback({ kind: "fusion-stage-update", action: "add", card: addedCard, cards: currentCards, step: currentCards.length });

    setEvent(
      "fusion",
      currentCards.length === 1
        ? `Etapa 1: ${addedCard.Name} selecionada para fusão.`
        : `Etapa 2 (${currentCards.length}/${MAX_FUSION_CARDS}): ${currentCards.map((c) => c.Name).join(" + ")}. Clique num espaço MON para fundir.`
    );
    return true;
  }

  function startOrToggleFusion(handIdx) {
    if (state.duelEnded || !state.hand[handIdx]) return false;
    if (!state.fusionModeActive) {
      state.fusionSelection = [];
      return toggleFusionCard(handIdx);
    }
    if (state.fusionSelection.length === 1 && state.fusionSelection[0] === handIdx) {
      const card = state.hand[handIdx];
      finishFusionMode();
      state.selectedHand = handIdx;
      pushAnimFeedback({ kind: "fusion-stage-update", action: "clear", card, cards: [], step: 0 });
      setEvent("fusion", `Modo fusão cancelado. ${card.Name} retornou à mão.`);
      return true;
    }
    return toggleFusionCard(handIdx);
  }

  function selectHandCard(index) {
    if (state.duelEnded) return false;
    state.selectedAttackerZone = null;
    if (state.fusionModeActive) return toggleFusionCard(index);

    if (state.selectedHand === index) {
      state.selectedHand = null;
      state.pendingPlacement = null;
    } else {
      state.selectedHand = index;
      if (!state.pendingPlacement || state.pendingPlacement.handIdx !== index) {
        state.pendingPlacement = null;
      }
    }
    return true;
  }

  function clearAttackSelection() {
    state.selectedAttackerZone = null;
  }

  function preparePlacement(handIdx, mode) {
    if (state.duelEnded) return false;
    if (state.activeSide !== "player") {
      setEvent("warn", "Aguarde o turno do jogador.");
      return false;
    }
    const card = state.hand[handIdx];
    if (!card) return false;
    const kind = getCardKind(card);
    if (state.playedCardThisTurn && kind !== "EQUIP") {
      setEvent("warn", "Você só pode fazer uma jogada principal por turno; equipamento é uma aplicação adicional.");
      return false;
    }
    if (kind === "TRAP" && mode !== "SET") {
      setEvent("warn", "Armadilhas precisam ser setadas.");
      return false;
    }
    if (kind === "MAGIC" && mode !== "SET" && mode !== "ACTIVATE") {
      setEvent("warn", "Magias podem ser setadas ou ativadas.");
      return false;
    }
    if (kind === "EQUIP") {
      if (!isSupportedEquipment(card)) {
        setEvent("warn", "Este equipamento ainda não possui compatibilidade cadastrada.");
        return false;
      }
      if (mode !== "EQUIP") {
        setEvent("warn", "Selecione Equipar para escolher um monstro no campo.");
        return false;
      }
    }

    finishFusionMode();
    state.selectedHand = handIdx;
    state.selectedAttackerZone = null;
    state.pendingPlacement = { handIdx, mode };

    const destino = kind === "EQUIP"
      ? "um monstro seu na linha MON"
      : kind === "MONSTER" ? "um espaço MON (parte de cima)" : "um espaço M/T (parte de baixo)";
    const acaoLabel =
      mode === "ATK" ? "invocar em ATK" :
      mode === "DEF" ? "invocar em DEF" :
      mode === "ACTIVATE" ? "ativar" :
      mode === "EQUIP" ? "equipar" : "setar";

    setEvent("target-slot", `Escolha ${destino} para ${acaoLabel} ${card.Name}.`);
    return true;
  }

  function placeCard(handIdx, targetZone, explicitMode = null) {
    if (state.duelEnded) return false;
    if (state.activeSide !== "player") {
      setEvent("warn", "Aguarde o turno do jogador.");
      return false;
    }
    const pendingCard = state.hand[handIdx];
    const pendingKind = pendingCard ? getCardKind(pendingCard) : null;
    if (state.playedCardThisTurn && pendingKind !== "EQUIP") {
      setEvent("warn", "Você só pode fazer uma jogada principal por turno; equipamento é uma aplicação adicional.");
      return false;
    }
    if (!targetZone) return false;

    const fusionEntries = getFusionSelectionEntries();
    const hasMultiFusion = state.fusionModeActive && fusionEntries.length >= 2 && !state.pendingPlacement;

    if (hasMultiFusion) {
      if (!targetZone.startsWith("player-m-")) {
        setEvent("warn", "Fusões de monstros devem ser invocadas na linha MON.");
        return false;
      }

      const fusionOutcome = resolveFusionSelection(fusionEntries);
      if (!fusionOutcome.resultCard || getCardKind(fusionOutcome.resultCard) !== "MONSTER") {
        return rejectInvalidFusion();
      }

      let mode = explicitMode || state.pendingPlacement?.mode || "ATK";
      if (mode !== "ATK" && mode !== "DEF") mode = "ATK";

      const consumedEntries = Array.isArray(fusionOutcome.consumedEntries)
        ? fusionOutcome.consumedEntries
        : fusionEntries.slice(0, -1);
      const removedByIndex = new Map();
      const survivorHandIdx = Number.isInteger(fusionOutcome.survivorEntry?.idx)
        ? fusionOutcome.survivorEntry.idx
        : null;
      const indicesToRemove = [...new Set([
        ...consumedEntries
          .filter((entry) => Number.isInteger(entry.idx))
          .map((entry) => entry.idx),
        ...(survivorHandIdx !== null ? [survivorHandIdx] : [])
      ])].sort((a, b) => b - a);

      // Remove também a carta sobrevivente da mão, mas não a envia ao GY.
      for (const idx of indicesToRemove) {
        const removed = state.hand.splice(idx, 1)[0];
        if (removed) removedByIndex.set(idx, removed);
      }
      for (const entry of consumedEntries) {
        const removed = removedByIndex.get(entry.idx);
        if (removed) sendToGraveyard("player", removed);
      }
      for (const generatedCard of (fusionOutcome.generatedDiscardCards || [])) {
        sendToGraveyard("player", generatedCard);
      }

      const survivorCard = fusionOutcome.resultCard;
      if (!survivorCard) return rejectInvalidFusion();

      state.field[targetZone] = {
        card: { ...survivorCard },
        position: mode,
        faceDown: false,
        attackedThisTurn: false,
        summonedTurn: state.turn
      };
      recalculateMonsterStats(state.field[targetZone]);

      pushAnimFeedback({
        kind: fusionOutcome.matched ? "fusion-combine" : "fusion-sequence",
        materials: consumedEntries.map((entry) => entry.card),
        resultCard: survivorCard,
        targetZone,
        steps: fusionOutcome.steps
      });

      finishFusionMode();
      state.selectedHand = null;
      state.pendingPlacement = null;
      state.playedCardThisTurn = true;

      const sequenceLabel = fusionEntries.map((entry) => entry.card.Name).join(" → ");
      setEvent(
        fusionOutcome.matched ? "fusion-success" : "fusion-sequence",
        `Sequência: ${sequenceLabel}. ${survivorCard.Name} permaneceu no campo em ${mode}.`
      );
      return true;
    }

    const card = state.hand[handIdx];
    if (!card) return false;

    const kind = getCardKind(card);

    if (kind === "MONSTER" && targetZone.startsWith("player-m-") && state.field[targetZone]) {
      const targetUnit = state.field[targetZone];
      if (!targetUnit.card || getCardKind(targetUnit.card) !== "MONSTER") {
        setEvent("warn", "A zona escolhida não contém um monstro que possa ser substituído.");
        return false;
      }
      let monsterMode = explicitMode || (state.pendingPlacement?.handIdx === handIdx ? state.pendingPlacement.mode : null);
      if (monsterMode !== "DEF") monsterMode = "ATK";
      const existingCard = targetUnit.card;
      const fusionResult = findPairFusionResult(existingCard, card);
      state.hand.splice(handIdx, 1);
      if (fusionResult) {
        sendToGraveyard("player", existingCard);
        sendToGraveyard("player", card);
        state.field[targetZone] = { card: { ...fusionResult }, position: monsterMode, faceDown: false, attackedThisTurn: false, summonedTurn: state.turn, summonMethod: "fusion" };
        recalculateMonsterStats(state.field[targetZone]);
        pushAnimFeedback({ kind: "field-fusion", existingCard, newCard: card, resultCard: fusionResult, targetZone });
        setEvent("fusion-success", existingCard.Name + " + " + card.Name + " = " + fusionResult.Name + ".");
      } else {
        sendToGraveyard("player", existingCard);
        state.field[targetZone] = { card: { ...card }, position: monsterMode, faceDown: false, attackedThisTurn: false, summonedTurn: state.turn };
        recalculateMonsterStats(state.field[targetZone]);
        pushAnimFeedback({ kind: "field-replace", discardedCard: existingCard, newCard: card, targetZone });
        setEvent("summon-replace", existingCard.Name + " foi enviado ao Cemitério para a entrada de " + card.Name + ".");
      }
      finishFusionMode();
      state.selectedHand = null;
      state.pendingPlacement = null;
      state.selectedAttackerZone = null;
      state.playedCardThisTurn = true;
      return true;
    }

    if (kind === "EQUIP") {
      const targetUnit = state.field[targetZone];
      if (!targetZone.startsWith("player-m-") || !targetUnit?.card || getCardKind(targetUnit.card) !== "MONSTER") {
        setEvent("warn", "Escolha um monstro seu que já esteja no campo para equipar.");
        return false;
      }

      const equipCard = card;
      const equipId = toFiniteNumber(equipCard.Id ?? equipCard.id);
      const equipEntry = equipId === null ? null : cardEffects[String(equipId)];
      const equipEffect = Array.isArray(equipEntry?.effects)
        ? equipEntry.effects.find((effect) => effect?.trigger === "on_equip")
        : null;
      const supportedAction = ["equip_boost", "change_to_machine", "harpie_copies"].includes(equipEffect?.action);
      if (!isSupportedEquipment(equipCard) || !supportedAction) {
        setEvent("warn", equipCard.Name + " ainda não possui uma ação de equipamento implementada.");
        return false;
      }

      const monster = targetUnit.card;
      const compatible = getEquipmentCompatibility(equipCard, monster) === true;
      if (!compatible) {
        setEvent("warn", equipCard.Name + " não é compatível com " + monster.Name + ". A carta continua na sua mão.");
        return false;
      }

      // Validar pré-condições específicas antes de consumir o equipamento.
      let harpie = null;
      let harpieZones = [];
      if (equipEffect.action === "harpie_copies") {
        harpie = cardsById.get(62);
        harpieZones = PLAYER_MON_ZONES.filter((zone) => !state.field[zone]).slice(0, 2);
        if (!harpie || harpieZones.length !== 2) {
          setEvent("warn", "Egotista Elegante precisa de dois espaços MON livres e da carta Dama Harpia cadastrada. O equipamento continua na mão.");
          return false;
        }
      }

      // Aplicar o efeito primeiro; somente depois mover a carta de equipamento ao Cemitério.
      if (equipEffect.action === "equip_boost") {
        const atkBonus = toFiniteNumber(equipEffect.atk) ?? EQUIP_BONUS;
        const defBonus = toFiniteNumber(equipEffect.def) ?? EQUIP_BONUS;
        const updatedMonster = { ...monster };
        if (!Number.isFinite(updatedMonster._rhBaseAttack)) updatedMonster._rhBaseAttack = getCardAtk(updatedMonster);
        if (!Number.isFinite(updatedMonster._rhBaseDefense)) updatedMonster._rhBaseDefense = getCardDef(updatedMonster);
        updatedMonster._rhEquipBonusAtk = (toFiniteNumber(updatedMonster._rhEquipBonusAtk) ?? 0) + atkBonus;
        updatedMonster._rhEquipBonusDef = (toFiniteNumber(updatedMonster._rhEquipBonusDef) ?? 0) + defBonus;
        targetUnit.card = updatedMonster;
        targetUnit.equipmentIds = [...(Array.isArray(targetUnit.equipmentIds) ? targetUnit.equipmentIds : []), equipId];
        const result = recalculateMonsterStats(targetUnit);
        if (!result || result.atk !== getCardAtk(updatedMonster) || result.def !== getCardDef(updatedMonster)) {
          // Não consome a carta se os atributos não foram efetivamente recalculados.
          targetUnit.card = monster;
          targetUnit.equipmentIds = (targetUnit.equipmentIds || []).filter((id) => id !== equipId);
          setEvent("warn", "Não foi possível aplicar os bônus do equipamento. A carta continua na mão.");
          return false;
        }
        state.hand.splice(handIdx, 1);
        sendToGraveyard("player", equipCard);
        pushAnimFeedback({ kind: "equip-success", equipCard, monsterCard: { ...updatedMonster }, targetZone, bonus: Math.max(atkBonus, defBonus), atkBonus, defBonus });
        setEvent("equip-success", equipCard.Name + " equipada em " + updatedMonster.Name + ". ATK +" + atkBonus + " / DEF +" + defBonus + ".");
      } else if (equipEffect.action === "change_to_machine") {
        const updatedMonster = { ...monster, Type: 13, CardType: 13, type: 13 };
        targetUnit.card = updatedMonster;
        targetUnit.equipmentIds = [...(Array.isArray(targetUnit.equipmentIds) ? targetUnit.equipmentIds : []), equipId];
        recalculateMonsterStats(targetUnit);
        state.hand.splice(handIdx, 1);
        sendToGraveyard("player", equipCard);
        pushAnimFeedback({ kind: "equip-success", equipCard, monsterCard: { ...updatedMonster }, targetZone, bonus: 0 });
        setEvent("equip-success", equipCard.Name + " transformou " + updatedMonster.Name + " em Máquina.");
      } else if (equipEffect.action === "harpie_copies") {
        state.hand.splice(handIdx, 1);
        sendToGraveyard("player", equipCard);
        for (const zone of harpieZones) {
          state.field[zone] = { card: { ...harpie }, position: "ATK", faceDown: false, attackedThisTurn: false, equipmentIds: [] };
        }
        pushAnimFeedback({ kind: "equip-success", equipCard, monsterCard: { ...harpie }, targetZone, bonus: 0, summonedCopies: 2 });
        setEvent("equip-success", "Egotista Elegante invocou duas cópias da Dama Harpia.");
      }

      finishFusionMode();
      state.selectedHand = null;
      state.pendingPlacement = null;
      state.selectedAttackerZone = null;
      state.playedCardThisTurn = true;
      return true;
    }

    if (state.field[targetZone]) {
      setEvent("warn", "Esse espaço já está ocupado.");
      return false;
    }

    const isST = kind === "MAGIC" || kind === "TRAP" || kind === "RITUAL";

    if (isST && !targetZone.startsWith("player-st-")) {
      setEvent("warn", "Magias e Armadilhas vão na linha M/T (parte de baixo).");
      return false;
    }
    if (!isST && !targetZone.startsWith("player-m-")) {
      setEvent("warn", "Monstros vão na linha MON.");
      return false;
    }

    let mode = explicitMode || (state.pendingPlacement?.handIdx === handIdx ? state.pendingPlacement.mode : null);
    if (!mode) mode = isST ? "SET" : "ATK";
    if (kind === "TRAP") mode = "SET";
    if (kind === "MAGIC" && mode !== "ACTIVATE") mode = "SET";

    if (kind === "MONSTER" && !["ATK", "DEF", "SET"].includes(mode)) mode = "ATK";
    const isFaceDown = (isST && mode === "SET") || (kind === "MONSTER" && mode === "SET");
    if (kind === "MONSTER" && mode === "SET") mode = "DEF";

    state.field[targetZone] = {
      card: kind === "MONSTER" ? { ...card } : card,
      position: mode,
      faceDown: isFaceDown,
      attackedThisTurn: false,
      summonedTurn: state.turn
    };
    recalculateMonsterStats(state.field[targetZone]);

    // Magias de terreno permanecem ativas no campo e recalculam todos os monstros.
    if (kind === "MAGIC" && FIELD_TERRAIN_RULES[toFiniteNumber(card.Id ?? card.id)]) {
      const previousTerrain = Object.entries(state.field).find(([zone, unit]) =>
        zone !== targetZone && zone.startsWith("player-st-") && !unit.faceDown &&
        FIELD_TERRAIN_RULES[toFiniteNumber(unit.card?.Id ?? unit.card?.id)]
      );
      if (previousTerrain) {
        sendToGraveyard("player", previousTerrain[1].card);
        delete state.field[previousTerrain[0]];
      }
    }
    recalculateAllMonsterStats();

    state.hand.splice(handIdx, 1);
    finishFusionMode();
    state.selectedHand = null;
    state.pendingPlacement = null;
    state.playedCardThisTurn = true;

    pushAnimFeedback({ kind: "card-play-out", card, targetZone });

    const msg =
      mode === "ACTIVATE" ? `${card.Name} ativada em ${targetZone.toUpperCase()}.` :
      mode === "SET" ? `${card.Name} setada em ${targetZone.toUpperCase()}.` :
      `${card.Name} invocada em ${mode}.`;

    setEvent("summon", `${msg} Você já pode encerrar o turno.`);
    return true;
  }

  function setMonsterPosition(zone, targetPos) {
    if (state.duelEnded || !zone || !zone.startsWith("player-m-")) return false;
    const unit = state.field[zone];
    if (!unit) return false;
    if (targetPos !== "ATK" && targetPos !== "DEF") return false;
    if (unit.position === targetPos) return false;

    if (targetPos === "DEF" && unit.attackedThisTurn) {
      setEvent("warn", "Este monstro já atacou neste turno e não pode ir para DEF.");
      return false;
    }

    unit.position = targetPos;
    // Monstros setados permanecem ocultos ao alternar a orientação no campo.
    if (unit.faceDown) {
      setEvent("position", "Posição do monstro setado alterada para " + targetPos + ", sem revelar a carta.");
    } else {
      setEvent("position", unit.card.Name + " mudou para " + targetPos + ".");
    }
    return true;
  }

  function toggleMonsterPosition(zone) {
    const unit = state.field[zone];
    if (!unit) return false;
    return setMonsterPosition(zone, unit.position === "ATK" ? "DEF" : "ATK");
  }

  let cardEffects = {};

  // Os valores originais ficam preservados. ATK/DEF exibidos são sempre
  // recalculados a partir da base + equipamentos + terreno ativo.
  const FIELD_TERRAIN_RULES = {
    330: { favorable: [4, 5, 8, 18] },       // Forest: Beast-Warrior, Beast, Insect, Plant
    331: { favorable: [2, 9, 17] },          // Wasteland: Zombie, Dinosaur, Rock
    332: { favorable: [0, 6, 14] },          // Mountain: Dragon, Winged Beast, Thunder
    333: { favorable: [3, 4] },              // Sogen: Warrior, Beast-Warrior
    334: { favorable: [14, 15], unfavorable: [13, 16] }, // Umi
    335: { favorable: [1, 7], unfavorable: [19] } // Yami: Spellcaster/Fiend favor; Fairy unfavorable
  };

  function getActiveTerrainId() {
    const entries = Object.entries(state.field || {}).filter(([zone]) => zone.startsWith("player-st-")).map(([, unit]) => unit);
    for (let i = entries.length - 1; i >= 0; i--) {
      const unit = entries[i];
      if (!unit?.card || unit.faceDown) continue;
      const id = toFiniteNumber(unit.card.Id ?? unit.card.id);
      if (id !== null && FIELD_TERRAIN_RULES[id]) return id;
    }
    return null;
  }

  function getTerrainBonus(card) {
    const terrainId = getActiveTerrainId();
    const rule = FIELD_TERRAIN_RULES[terrainId];
    if (!rule || !card || getCardKind(card) !== "MONSTER") return { atk: 0, def: 0 };
    const type = toFiniteNumber(card.Type ?? card.CardType ?? card.type);
    if (rule.favorable.includes(type)) return { atk: 500, def: 500 };
    if (rule.unfavorable?.includes(type)) return { atk: -500, def: -500 };
    return { atk: 0, def: 0 };
  }

  function recalculateMonsterStats(unit) {
    if (!unit?.card || getCardKind(unit.card) !== "MONSTER") return null;
    const card = unit.card;
    if (!Number.isFinite(card._rhBaseAttack)) card._rhBaseAttack = getCardAtk(card);
    if (!Number.isFinite(card._rhBaseDefense)) card._rhBaseDefense = getCardDef(card);
    const equipAtk = toFiniteNumber(card._rhEquipBonusAtk) ?? 0;
    const equipDef = toFiniteNumber(card._rhEquipBonusDef) ?? 0;
    const terrain = getTerrainBonus(card);
    card.Attack = card.Atk = card.atk = card._rhBaseAttack + equipAtk + terrain.atk;
    card.Defense = card.Def = card.def = card._rhBaseDefense + equipDef + terrain.def;
    unit.terrainBonus = terrain;
    return { atk: card.Attack, def: card.Defense, terrain };
  }

  function recalculateAllMonsterStats() {
    for (const unit of Object.values(state.field || {})) {
      if (unit?.card && getCardKind(unit.card) === "MONSTER") recalculateMonsterStats(unit);
    }
  }

  function setCardEffects(effectData = {}) {
    cardEffects = effectData && typeof effectData === "object" ? effectData : {};
  }

  function hasCardEffect(card, action) {
    const id = Number(card?.Id ?? card?.id);
    const entry = cardEffects[String(id)];
    return Array.isArray(entry?.effects) && entry.effects.some((effect) =>
      effect && effect.trigger === "on_attack" && effect.action === action
    );
  }

  function getAttackDamageMultiplier(card) {
    return hasCardEffect(card, "piercing_double_damage") ? 2 : 1;
  }

  function executeDirectAttack(attackerZone) {
    if (state.duelEnded || state.activeSide !== "player" || !attackerZone) return false;
    const attacker = state.field[attackerZone];
    if (!attacker || attacker.position !== "ATK" || attacker.attackedThisTurn) return false;
    if (state.turn === 1) {
      setEvent("warn", "No Turno 1 ainda não é permitido atacar.");
      return false;
    }
    if (getEnemyMonsters().length > 0) {
      setEvent("warn", "O oponente possui monstros no campo para enfrentar.");
      return false;
    }

    const atkVal = getCardAtk(attacker.card);
    attacker.attackedThisTurn = true;
    state.selectedAttackerZone = null;

    applyLpChange("enemy", -atkVal);
    setEvent("direct-attack", `Ataque Direto! ${attacker.card.Name} causou ${atkVal} de dano.`);
    checkVictory();
    return true;
  }

  function selectAttacker(zone) {
    if (state.duelEnded || !zone || !zone.startsWith("player-m-")) return false;
    if (state.activeSide !== "player") {
      setEvent("warn", "Aguarde o seu turno para atacar.");
      return false;
    }
    const unit = state.field[zone];
    if (!unit) return false;

    if (state.turn === 1) {
      setEvent("warn", "No Turno 1 ainda não é permitido atacar.");
      return false;
    }
    if (unit.position !== "ATK") {
      setEvent("warn", "Apenas monstros em modo ATK podem atacar.");
      return false;
    }
    if (unit.attackedThisTurn) {
      setEvent("warn", `${unit.card.Name} já atacou neste turno.`);
      return false;
    }

    state.selectedHand = null;
    state.pendingPlacement = null;
    finishFusionMode();

    if (getEnemyMonsters().length === 0) {
      return executeDirectAttack(zone);
    }

    state.selectedAttackerZone = state.selectedAttackerZone === zone ? null : zone;
    if (state.selectedAttackerZone) {
      setEvent("battle-ready", `Arraste ou clique em um monstro do oponente para atacar com ${unit.card.Name}.`);
    }
    return true;
  }

  function attack(defenderZone = null, forcedAttackerZone = null) {
    if (state.duelEnded || state.activeSide !== "player") return false;
    const attackerZone = forcedAttackerZone || state.selectedAttackerZone;
    if (!attackerZone) return false;

    const attacker = state.field[attackerZone];
    if (!attacker || attacker.position !== "ATK" || attacker.attackedThisTurn) return false;
    if (state.turn === 1) {
      setEvent("warn", "No Turno 1 ainda não é permitido atacar.");
      return false;
    }

    const enemyMonsters = getEnemyMonsters();
    let targetZone = defenderZone;

    if (!targetZone || !state.field[targetZone]) {
      if (enemyMonsters.length > 0) targetZone = enemyMonsters[0];
      else return executeDirectAttack(attackerZone);
    }

    const defender = state.field[targetZone];
    if (!defender || !targetZone.startsWith("enemy-m-")) return false;

    const atkVal = getCardAtk(attacker.card);
    attacker.attackedThisTurn = true;
    state.selectedAttackerZone = null;

    defender.faceDown = false;
    const defAtk = getCardAtk(defender.card);
    const defDef = getCardDef(defender.card);

    if (defender.position === "ATK") {
      if (atkVal > defAtk) {
        const dmg = atkVal - defAtk;
        destroyCardAt(targetZone);
        applyLpChange("enemy", -dmg);
        setEvent("battle-win", `${attacker.card.Name} (${atkVal}) destruiu ${defender.card.Name} (${defAtk})! -${dmg} LP.`);
      } else if (atkVal < defAtk) {
        const dmg = defAtk - atkVal;
        destroyCardAt(attackerZone);
        applyLpChange("player", -dmg);
        setEvent("battle-loss", `${attacker.card.Name} (${atkVal}) foi destruído por ${defender.card.Name} (${defAtk})! -${dmg} LP.`);
      } else {
        destroyCardAt(attackerZone);
        destroyCardAt(targetZone);
        setEvent("battle-tie", `Empate! ${attacker.card.Name} e ${defender.card.Name} foram destruídos.`);
      }
    } else {
      if (atkVal > defDef) {
        const piercingDamage = (atkVal - defDef) * (hasCardEffect(attacker.card, "piercing_double_damage") ? 2 : 1);
        destroyCardAt(targetZone);
        if (hasCardEffect(attacker.card, "piercing_double_damage")) {
          applyLpChange("enemy", -piercingDamage);
          setEvent("battle-piercing", `${attacker.card.Name} atravessou a defesa de ${defender.card.Name} e causou ${piercingDamage} de dano!`);
        } else {
          setEvent("battle-win", `${attacker.card.Name} (${atkVal}) destruiu ${defender.card.Name} em DEF (${defDef}).`);
        }
      } else if (atkVal < defDef) {
        const recoil = defDef - atkVal;
        applyLpChange("player", -recoil);
        setEvent("battle-recoil", `Defesa bloqueou! ${defender.card.Name} (DEF ${defDef}) causou ${recoil} de recuo.`);
      } else {
        setEvent("battle-tie", `Empate na defesa! Nenhum monstro destruído.`);
      }
    }

    checkVictory();
    return true;
  }

  function runSimpleEnemyTurn(enemyTurnNumber) {
    const notes = [];
    const freeEnemyZone = ENEMY_MON_ZONES.find((z) => !state.field[z]);
    const monsterPool = (state.cards.length ? state.cards : FALLBACK_CARDS).filter(
      (card) => getCardKind(card) === "MONSTER"
    );

    if (freeEnemyZone && monsterPool.length) {
      const playerMonsters = getPlayerMonsters().map((zone) => state.field[zone]);
      const strongestPlayerAtk = playerMonsters.reduce(
        (max, unit) => Math.max(max, getCardAtk(unit.card)), 0
      );
      const availableChoices = [...monsterPool]
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.min(5, monsterPool.length));
      const picked = availableChoices.reduce((best, card) => {
        if (!best) return card;
        const score = getCardAtk(card) * 1.15 + getCardDef(card) * 0.35;
        const bestScore = getCardAtk(best) * 1.15 + getCardDef(best) * 0.35;
        return score > bestScore ? card : best;
      }, null);

      if (picked) {
        const shouldDefend = playerMonsters.length > 0 &&
          getCardAtk(picked) < strongestPlayerAtk &&
          getCardDef(picked) >= getCardAtk(picked);
        state.field[freeEnemyZone] = {
          card: { ...picked },
          position: shouldDefend ? "DEF" : "ATK",
          faceDown: false,
          attackedThisTurn: false,
          summonedTurn: enemyTurnNumber
        };
        if (state.enemyDeck > 0) state.enemyDeck -= 1;
        notes.push(`${profiles.opponent.name} invocou ${picked.Name} em ${shouldDefend ? "DEF" : "ATK"}`);
        recalculateMonsterStats(state.field[freeEnemyZone]);
        if (resolvePlayerTrapOnEnemySummon(freeEnemyZone)) notes.push("Uma armadilha destruiu o monstro recém-invocado.");
      }
    }

    if (enemyTurnNumber > 1) {
      for (const eZone of getEnemyMonsters()) {
        if (state.duelEnded) break;
        const eUnit = state.field[eZone];
        if (!eUnit || eUnit.position !== "ATK" || eUnit.attackedThisTurn) continue;
        if (resolvePlayerTrapOnEnemyAttack(eZone)) {
          notes.push("Uma armadilha destruiu o monstro atacante.");
          continue;
        }

        const atkVal = getCardAtk(eUnit.card);
        const playerZones = getPlayerMonsters();
        if (!playerZones.length) {
          eUnit.attackedThisTurn = true;
          applyLpChange("player", -atkVal);
          notes.push(`${eUnit.card.Name} atacou diretamente (-${atkVal} LP)`);
          checkVictory();
          continue;
        }

        let bestTarget = null;
        let bestScore = -Infinity;
        for (const pZone of playerZones) {
          const pUnit = state.field[pZone];
          if (!pUnit) continue;
          const pAtk = getCardAtk(pUnit.card);
          const pDef = getCardDef(pUnit.card);
          let score = -Infinity;

          if (pUnit.position === "ATK") {
            if (atkVal > pAtk) score = 1000 + (atkVal - pAtk);
          } else if (atkVal > pDef) {
            score = 800 + (atkVal - pDef);
          }

          if (score > bestScore) {
            bestScore = score;
            bestTarget = pZone;
          }
        }

        if (bestTarget && bestScore > 0) {
          const target = state.field[bestTarget];
          const targetName = target.card.Name;
          const targetPosition = target.position;
          const targetValue = targetPosition === "ATK" ? getCardAtk(target.card) : getCardDef(target.card);
          eUnit.attackedThisTurn = true;
          target.faceDown = false;

          if (targetPosition === "ATK") {
            const damage = atkVal - targetValue;
            destroyCardAt(bestTarget);
            applyLpChange("player", -damage);
            notes.push(`${eUnit.card.Name} destruiu ${targetName} e causou ${damage} de dano`);
          } else {
            destroyCardAt(bestTarget);
            notes.push(`${eUnit.card.Name} rompeu a defesa de ${targetName}`);
          }
        } else {
          eUnit.position = "DEF";
          eUnit.faceDown = false;
          notes.push(`${eUnit.card.Name} mudou para DEF para evitar uma troca desfavorável`);
        }

        if (checkVictory()) break;
      }
    }

    return notes.length ? notes.join(" · ") : `${profiles.opponent.name} encerrou o turno.`;
  }

  function resetTurnFlags() {
    state.selectedHand = null;
    state.pendingPlacement = null;
    finishFusionMode();
    state.selectedAttackerZone = null;
    state.playedCardThisTurn = false;
  }

  // Passa do turno do oponente (+1) de volta para o turno do jogador (+1)
  function endEnemyTurn(enemySummary = "") {
    if (state.duelEnded) return false;
    state.turn += 1;
    state.activeSide = "player";
    resetTurnFlags();

    for (const z of PLAYER_MON_ZONES) {
      if (state.field[z]) state.field[z].attackedThisTurn = false;
    }

    const drawn = refillHandUpToMax();
    const summaryPrefix = enemySummary ? `${enemySummary}. ` : "";
    setEvent(
      "turn",
      `Turno ${state.turn} (Jogador) — ${summaryPrefix}${drawn > 0 ? `Você comprou ${drawn} carta(s).` : "Mão completa."}`
    );
    return true;
  }

  // Avança exatamente 1 turno (seja do jogador para o oponente ou do oponente para o jogador)
  function stepTurn() {
    if (state.duelEnded) return false;

    if (state.activeSide === "player") {
      state.turn += 1;
      state.activeSide = "enemy";
      resetTurnFlags();

      for (const z of ENEMY_MON_ZONES) {
        if (state.field[z]) state.field[z].attackedThisTurn = false;
      }

      const enemySummary = runSimpleEnemyTurn(state.turn);
      if (state.duelEnded) return true;

      return endEnemyTurn(enemySummary);
    }

    return endEnemyTurn();
  }

  function endTurn() {
    if (state.duelEnded) return false;
    if (
      state.activeSide === "player" &&
      state.hand.length > 0 &&
      !state.playedCardThisTurn &&
      hasAnyLegalHandPlay()
    ) {
      setEvent("warn", "Você precisa jogar 1 carta da mão no campo antes de encerrar o turno.");
      return false;
    }

    return stepTurn();
  }

  function surrender() {
    if (state.duelEnded) return false;
    state.duelEnded = true;
    state.winner = "opponent";
    state.playerLp = 0;
    setEvent("surrender", "Você se rendeu! Retornando ao Home...");
    return true;
  }

  function initDuel() {
    refreshProfiles();
    state.field = {};
    state.hand = [];
    state.playerGy = [];
    state.enemyGy = [];
    state.enemyHand = 5;
    state.enemyDeck = 30;
    state.selectedHand = null;
    state.pendingPlacement = null;
    finishFusionMode();
    state.selectedAttackerZone = null;
    state.playedCardThisTurn = false;
    state.turn = 1;
    state.activeSide = "player";
    state.duelEnded = false;
    state.winner = null;
    state.lpFeedback = null;
    state.animFeedback = null;
    state.playerLp = state.playerMaxLp;
    state.enemyLp = state.enemyMaxLp;

    const pool = state.cards.length ? state.cards : FALLBACK_CARDS;
    state.deck = [...pool].sort(() => Math.random() - 0.5);
    refillHandUpToMax();

    const starterEnemy =
      pool.find((c) => getCardKind(c) === "MONSTER" && getCardAtk(c) <= 1600) ||
      pool.find((c) => getCardKind(c) === "MONSTER") ||
      FALLBACK_CARDS[2];

    if (starterEnemy) {
      state.field["enemy-m-3"] = {
        card: { ...starterEnemy },
        position: "ATK",
        faceDown: false,
        attackedThisTurn: false,
        summonedTurn: 1
      };
      recalculateMonsterStats(state.field["enemy-m-3"]);
    }

    setEvent("init", "Turno 1 (Jogador): jogue 1 carta da mão para poder passar o turno.");
  }

  global.DuelEngine = {
    MAX_HAND_SIZE,
    MAX_FUSION_CARDS,
    state,
    profiles,
    getCardKind,
    getCardAtk,
    getCardDef,
    getEquipmentCompatibility,
    setCardEffects,
    isSupportedEquipment,
    resolveFusionSelection,
    refreshProfiles,
    setCards,
    applyLpChange,
    initDuel,
    drawCard,
    refillHandUpToMax,
    selectHandCard,
    toggleFusionCard,
    startOrToggleFusion,
    finishFusionMode,
    rejectInvalidFusion,
    clearAttackSelection,
    preparePlacement,
    placeCard,
    setMonsterPosition,
    toggleMonsterPosition,
    executeDirectAttack,
    selectAttacker,
    attack,
    stepTurn,
    endEnemyTurn,
    endTurn,
    surrender
  };
})(window);