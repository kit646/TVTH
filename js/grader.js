export function normalizeVi(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanText(str) {
  return normalizeVi(str)
    .replace(/[.,;:!?“”"'`()[\]{}–—\-…/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeIYVariant(str) {
  return cleanText(str).replace(/\b(h|k|l|m|s|t)y\b/g, '$1i').replace(/\b(h|k|l|m|s|t)y(?=[a-z])/g, '$1i');
}

export function levenshteinSimilarity(a, b) {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  if (a === b) return 1;

  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return 1 - dp[m][n] / Math.max(m, n);
}

function tokenize(str) {
  const c = cleanText(str);
  return c ? c.split(' ') : [];
}

function lcsLength(arrA, arrB) {
  const m = arrA.length;
  const n = arrB.length;
  if (!m || !n) return 0;
  let prev = new Array(n + 1).fill(0);
  let curr = new Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (arrA[i - 1] === arrB[j - 1]) {
        curr[j] = prev[j - 1] + 1;
      } else {
        curr[j] = Math.max(prev[j], curr[j - 1]);
      }
    }
    [prev, curr] = [curr, prev];
    curr.fill(0);
  }
  return prev[n];
}

export function tokenMetrics(userStr, refStr) {
  const uTokens = tokenize(userStr);
  const rTokens = tokenize(refStr);
  if (!uTokens.length || !rTokens.length) {
    return { precision: 0, recall: 0, f1: 0, lcsRatio: 0, uTokens, rTokens };
  }

  const rCounts = new Map();
  for (const t of rTokens) rCounts.set(t, (rCounts.get(t) || 0) + 1);

  let overlap = 0;
  for (const t of uTokens) {
    const cnt = rCounts.get(t) || 0;
    if (cnt > 0) {
      overlap++;
      rCounts.set(t, cnt - 1);
    }
  }

  const precision = overlap / uTokens.length;
  const recall = overlap / rTokens.length;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const lcs = lcsLength(uTokens, rTokens);
  const lcsRatio = lcs / Math.max(uTokens.length, rTokens.length);

  return { precision, recall, f1, lcsRatio, uTokens, rTokens };
}

const ERROR_TYPE_ALIASES = {
  'Chập cấu trúc': [
    'chap cau truc',
    'lan lon cau truc',
    'trung lap cau truc',
    'chap thanh phan',
    'nham lan cau truc',
    'chap cau truc cau ghep',
  ],
  'Dùng sai hư từ': [
    'dung sai hu tu',
    'sai hu tu',
    'dung hu tu sai',
    'nham hu tu',
  ],
  'Không tương hợp về nghĩa': [
    'khong tuong hop ve nghia',
    'khong tuong hop nghia',
    'sai nghia',
    'sai quan he ngu nghia',
    'khong hop nghia',
    'mau thuan ve nghia',
    'ket hop tu khong hop nghia',
  ],
  'Sai logic': [
    'sai logic',
    'sai lo gic',
    'vo ly',
    'phi logic',
    'mau thuan logic',
    'sai ve logic',
  ],
  'Sai quan hệ từ': [
    'sai quan he tu',
    'dung sai quan he tu',
    'sai qht',
    'dung sai quan he tu trong cau ghep',
    'sai quan he tu chi muc dich',
    'thua quan he tu',
  ],
  'Sai quy chiếu': [
    'sai quy chieu',
    'nham quy chieu',
    'lech quy chieu',
    'sai chu the quy chieu',
  ],
  'Sai trật tự sắp đặt các thành phần': [
    'sai trat tu sap dat cac thanh phan',
    'sai trat tu thanh phan',
    'sai vi tri thanh phan',
    'sap xep sai thanh phan',
    'dao trat tu thanh phan',
  ],
  'Sai trật tự từ': [
    'sai trat tu tu',
    'dao trat tu tu',
    'sai vi tri tu',
    'sap xep sai tu',
  ],
  'Thiếu bổ ngữ': [
    'thieu bo ngu',
    'thieu bn',
    'thieu bo ngu phan vi ngu',
    'thieu thanh phan bo ngu',
  ],
  'Thiếu chủ ngữ': [
    'thieu chu ngu',
    'thieu cn',
    'khong co chu ngu',
    'mat chu ngu',
    'thieu chu ngu o 2 ve cau ghep',
    'thieu danh tu cum dt lam chu ngu',
  ],
  'Thiếu cụm chủ - vị': [
    'thieu cum chu vi',
    'thieu cum c v',
    'thieu cv',
    'thieu nong cot cau',
    'thieu nong cot',
    'cau thieu nong cot',
    'thieu ca chu ngu va vi ngu',
  ],
  'Thiếu vị ngữ': [
    'thieu vi ngu',
    'thieu vn',
    'khong co vi ngu',
    'mat vi ngu',
  ],
};

const ERROR_NEAR_RELATIONS = [
  ['Sai trật tự từ', 'Sai trật tự sắp đặt các thành phần', 'Rất gần với phân loại trật tự thành phần/từ'],
  ['Thiếu cụm chủ - vị', 'Thiếu chủ ngữ', 'Nhóm lỗi thiếu thành phần nòng cốt câu'],
  ['Thiếu cụm chủ - vị', 'Thiếu vị ngữ', 'Nhóm lỗi thiếu thành phần nòng cốt câu'],
  ['Dùng sai hư từ', 'Sai quan hệ từ', 'Quan hệ từ là một tiểu loại của hư từ'],
  ['Không tương hợp về nghĩa', 'Sai logic', 'Hai lỗi ngữ nghĩa – logic gần nhau'],
];

const LINK_TYPE_ALIASES = {
  'Liên tưởng bộ phận': ['lien tuong bo phan', 'phep lien tuong bo phan'],
  'Liên tưởng tổng thể': ['lien tuong tong the', 'phep lien tuong tong the'],
  'Liên tưởng từ tổng thể đến bộ phận': [
    'lien tuong tu tong the den bo phan',
    'lien tuong tong the den bo phan',
    'tong the den bo phan',
    'lien tuong tong the bo phan',
  ],
  'Liên tưởng định vị': ['lien tuong dinh vi', 'phep lien tuong dinh vi'],
  'Liên tưởng đồng loại': ['lien tuong dong loai', 'phep lien tuong dong loai'],
  'Lặp cấu trúc': ['lap cau truc', 'phep lap cau truc', 'lap cu phap'],
  'Lặp từ ngữ': ['lap tu ngu', 'phep lap tu ngu', 'lap tu', 'phep lap tu'],
  'Nối kết ngữ': ['noi ket ngu', 'phep noi ket ngu', 'phep noi bang ket ngu'],
  'Nối kết từ': ['noi ket tu', 'phep noi ket tu', 'phep noi bang ket tu'],
  'Thế đại từ': ['the dai tu', 'phep the dai tu'],
  'Thế đồng nghĩa': ['the dong nghia', 'phep the dong nghia'],
  'Thế đồng nghĩa ngữ cảnh': [
    'the dong nghia ngu canh',
    'phep the dong nghia ngu canh',
    'the ngu canh',
  ],
  'Tuyến tính': [
    'tuyen tinh',
    'phep tuyen tinh',
    'tuyen tinh trat tu truoc sau',
    'trat tu truoc sau',
  ],
  'Đối phủ định': ['doi phu dinh', 'phep doi phu dinh'],
  'Đối trái nghĩa': ['doi trai nghia', 'phep doi trai nghia', 'doi tu trai nghia'],
};

const LINK_TYPE_FAMILIES = [
  {
    familyLabel: 'Phép thế',
    triggers: ['phep the', 'the'],
    members: ['Thế đồng nghĩa', 'Thế đại từ', 'Thế đồng nghĩa ngữ cảnh'],
  },
  {
    familyLabel: 'Phép liên tưởng',
    triggers: ['phep lien tuong', 'lien tuong'],
    members: [
      'Liên tưởng bộ phận',
      'Liên tưởng tổng thể',
      'Liên tưởng từ tổng thể đến bộ phận',
      'Liên tưởng định vị',
      'Liên tưởng đồng loại',
    ],
  },
  {
    familyLabel: 'Phép nối',
    triggers: ['phep noi', 'noi', 'lien ket noi', 'noi ket'],
    members: ['Nối kết ngữ', 'Nối kết từ'],
  },
  {
    familyLabel: 'Phép lặp',
    triggers: ['phep lap', 'lap'],
    members: ['Lặp cấu trúc', 'Lặp từ ngữ'],
  },
  {
    familyLabel: 'Phép đối',
    triggers: ['phep doi', 'doi'],
    members: ['Đối phủ định', 'Đối trái nghĩa'],
  },
];

function stripPrefix(cleaned, prefixes) {
  for (const p of prefixes) {
    if (cleaned.startsWith(p + ' ')) {
      return cleaned.slice(p.length + 1).trim();
    }
  }
  return cleaned;
}

function findBestCategoryMatch(userClean, categories, aliasesMap) {
  let best = { category: null, score: 0 };
  for (const cat of categories) {
    const candidates = [cleanText(cat), ...(aliasesMap[cat] || [])];
    for (const cand of candidates) {
      if (userClean === cand) return { category: cat, score: 1 };
      const lev = levenshteinSimilarity(userClean, cand);
      const { f1 } = tokenMetrics(userClean, cand);
      const score = Math.max(lev, 0.55 * f1 + 0.45 * lev);
      if (score > best.score) {
        best = { category: cat, score };
      }
    }
  }
  return best;
}

function gradeErrorTypeField(item, rawInput, allErrorTypes) {
  const input = String(rawInput ?? '').trim();
  if (!input) {
    return {
      status: 'empty',
      score: 0,
      userText: '',
      expected: item.errorType,
      hint: 'Chưa nhập loại lỗi.',
    };
  }

  const stripped = stripPrefix(cleanText(input), ['loi cau', 'loi']);
  const targetClean = cleanText(item.errorType);
  const targetAliases = [targetClean, ...(ERROR_TYPE_ALIASES[item.errorType] || [])];
  if (item.note) {
    targetAliases.push(cleanText(item.note));
  }

  if (targetAliases.includes(stripped) || targetAliases.includes(cleanText(input))) {
    return {
      status: 'exact',
      score: 100,
      userText: input,
      expected: item.errorType,
      hint: 'Xác định chính xác loại lỗi.',
    };
  }

  // Compute best similarity against target and its aliases
  let targetScore = 0;
  for (const cand of targetAliases) {
    const lev = levenshteinSimilarity(stripped, cand);
    const { f1 } = tokenMetrics(stripped, cand);
    const sim = Math.max(lev, 0.55 * f1 + 0.45 * lev);
    if (sim > targetScore) targetScore = sim;
  }

  if (targetScore >= 0.58) {
    const pct = Math.round(Math.min(92, targetScore * 100));
    return {
      status: 'close',
      score: pct,
      userText: input,
      expected: item.errorType,
      hint: `Gần đúng (${pct}%) — đáp án chuẩn là “${item.errorType}”.`,
    };
  }

  // Check closely related error categories (e.g. Thiếu CN vs Thiếu cụm C-V)
  const bestOverall = findBestCategoryMatch(stripped, allErrorTypes, ERROR_TYPE_ALIASES);
  if (bestOverall.category && bestOverall.score >= 0.72) {
    for (const [a, b, reason] of ERROR_NEAR_RELATIONS) {
      if (
        (bestOverall.category === a && item.errorType === b) ||
        (bestOverall.category === b && item.errorType === a)
      ) {
        return {
          status: 'close',
          score: 68,
          userText: input,
          expected: item.errorType,
          hint: `Gần đúng (${reason}; đáp án gốc là “${item.errorType}”).`,
        };
      }
    }
    return {
      status: 'wrong',
      score: 25,
      userText: input,
      expected: item.errorType,
      hint: `Bạn nhập gần giống nhóm “${bestOverall.category}”, còn đáp án gốc là “${item.errorType}”.`,
    };
  }

  return {
    status: 'wrong',
    score: Math.round(targetScore * 100),
    userText: input,
    expected: item.errorType,
    hint: `Chưa trùng với đáp án gốc (“${item.errorType}”).`,
  };
}

function gradeFixField(item, rawInput) {
  const input = String(rawInput ?? '').trim();
  if (!input) {
    return {
      status: 'empty',
      score: 0,
      userText: '',
      expected: item.fix,
      hint: 'Chưa nhập câu đã sửa.',
    };
  }

  const userClean = cleanText(input);
  const refClean = cleanText(item.fix);
  const qClean = cleanText(item.question);

  if (userClean === qClean) {
    return {
      status: 'wrong',
      score: 0,
      userText: input,
      expected: item.fix,
      hint: 'Câu bạn nhập giống hệt câu đề chưa được sửa lỗi.',
    };
  }

  if (userClean === refClean) {
    return {
      status: 'exact',
      score: 100,
      userText: input,
      expected: item.fix,
      hint: 'Câu sửa khớp hoàn toàn với đáp án gốc.',
    };
  }

  const { precision, recall, f1, lcsRatio, uTokens, rTokens } = tokenMetrics(userClean, refClean);
  const lev = levenshteinSimilarity(userClean, refClean);
  let combined = 0.5 * f1 + 0.3 * lcsRatio + 0.2 * lev;

  // Identify newly introduced / changed words from question -> fix
  const qCounts = new Map();
  for (const t of tokenize(qClean)) qCounts.set(t, (qCounts.get(t) || 0) + 1);
  const changedTokens = [];
  const tempCounts = new Map(qCounts);
  for (const t of rTokens) {
    const c = tempCounts.get(t) || 0;
    if (c > 0) tempCounts.set(t, c - 1);
    else changedTokens.push(t);
  }

  const uTokenSet = new Set(uTokens);
  const changedMatched = changedTokens.filter((t) => uTokenSet.has(t)).length;
  const changedCoverage = changedTokens.length ? changedMatched / changedTokens.length : 1;

  // Guard: if user barely edited the broken sentence without hitting the actual repair tokens
  const simToQuestion = levenshteinSimilarity(userClean, qClean);
  if (changedTokens.length > 0 && changedMatched === 0 && simToQuestion > 0.9) {
    combined = Math.min(combined, 0.56);
  }

  // Detect shortened valid core repair (e.g., typing just the corrected predicate/clause)
  const isShortenedCore =
    precision >= 0.78 && recall >= 0.25 && changedTokens.length > 0 && changedCoverage >= 0.6;

  if (combined >= 0.92 && (changedTokens.length === 0 || changedCoverage >= 0.5)) {
    return {
      status: 'exact',
      score: Math.round(combined * 100),
      userText: input,
      expected: item.fix,
      hint: `Câu sửa khớp gần như trọn vẹn (${Math.round(combined * 100)}%).`,
    };
  }

  if (combined >= 0.62 || isShortenedCore) {
    const pct = Math.round(Math.max(64, Math.min(91, (isShortenedCore ? Math.max(combined, 0.74) : combined) * 100)));
    const hint = isShortenedCore && recall < 0.65
      ? `Gần đúng (${pct}%): bạn đã sửa phần trọng tâm; viết đủ cả câu sẽ trọn vẹn hơn.`
      : `Gần đúng (${pct}%): ý nghĩa và cấu trúc gần với câu sửa gốc (có thể khác vài từ diễn đạt).`;
    return {
      status: 'close',
      score: pct,
      userText: input,
      expected: item.fix,
      hint,
    };
  }

  return {
    status: 'wrong',
    score: Math.round(combined * 100),
    userText: input,
    expected: item.fix,
    hint: `Khác khá nhiều so với câu sửa gốc (${Math.round(combined * 100)}%). Hãy đối chiếu câu sửa bên dưới.`,
  };
}

export function gradeCauSai(item, { errorTypeInput, fixInput }, allErrorTypes = []) {
  const errorRes = gradeErrorTypeField(item, errorTypeInput, allErrorTypes);
  const fixRes = gradeFixField(item, fixInput);

  const score = Math.round(errorRes.score * 0.45 + fixRes.score * 0.55);
  let verdict = 'wrong';
  if (errorRes.status === 'exact' && fixRes.status === 'exact') {
    verdict = 'exact';
  } else if (
    errorRes.status === 'exact' ||
    fixRes.status === 'exact' ||
    errorRes.status === 'close' ||
    fixRes.status === 'close'
  ) {
    verdict = 'close';
  }

  return {
    verdict,
    score,
    fields: {
      errorType: errorRes,
      fix: fixRes,
    },
  };
}

function gradeLinkTypeField(item, rawInput, allLinkTypes) {
  const input = String(rawInput ?? '').trim();
  const expectedLabel = (item.linkTypes || []).join(', ');
  if (!input) {
    return {
      status: 'empty',
      score: 0,
      userText: '',
      expected: expectedLabel,
      hint: 'Chưa nhập tên phép liên kết.',
    };
  }

  const parts = input
    .split(/[,;+/]|(?:\s+và\s+)/i)
    .map((p) => stripPrefix(cleanText(p), ['phep lien ket', 'phep']))
    .filter(Boolean);

  const whole = stripPrefix(cleanText(input), ['phep lien ket', 'phep']);
  const candidatesToTest = [...new Set([whole, ...parts])].filter(Boolean);

  // Check exact / alias match against each expected linkType
  const targets = item.linkTypes || [];
  let matchedExact = 0;
  let bestTargetSim = 0;

  for (const target of targets) {
    const aliases = [cleanText(target), ...(LINK_TYPE_ALIASES[target] || [])];
    let exactHit = false;
    for (const u of candidatesToTest) {
      if (aliases.includes(u)) {
        exactHit = true;
        break;
      }
      for (const a of aliases) {
        const lev = levenshteinSimilarity(u, a);
        const { f1 } = tokenMetrics(u, a);
        const sim = Math.max(lev, 0.55 * f1 + 0.45 * lev);
        if (sim > bestTargetSim) bestTargetSim = sim;
      }
    }
    if (exactHit) matchedExact++;
  }

  if (matchedExact === targets.length && targets.length > 0) {
    return {
      status: 'exact',
      score: 100,
      userText: input,
      expected: expectedLabel,
      hint: 'Xác định chính xác phép liên kết.',
    };
  }

  // Check broader family match (e.g. "Phép thế" for "Thế đồng nghĩa")
  for (const fam of LINK_TYPE_FAMILIES) {
    const matchesTrigger = candidatesToTest.some((u) => fam.triggers.includes(u));
    const targetInFamily = targets.some((t) => fam.members.includes(t));
    if (matchesTrigger && targetInFamily) {
      return {
        status: 'close',
        score: 76,
        userText: input,
        expected: expectedLabel,
        hint: `Gần đúng: đúng nhóm lớn “${fam.familyLabel}”, đáp án cụ thể là “${expectedLabel}”.`,
      };
    }
  }

  // Check if user wrote a sibling in the same family (e.g. "Thế đại từ" vs "Thế đồng nghĩa")
  const bestCat = findBestCategoryMatch(whole, allLinkTypes, LINK_TYPE_ALIASES);
  if (bestCat.category && bestCat.score >= 0.72) {
    const sharedFamily = LINK_TYPE_FAMILIES.find(
      (f) => f.members.includes(bestCat.category) && targets.some((t) => f.members.includes(t))
    );
    if (sharedFamily) {
      return {
        status: 'close',
        score: 70,
        userText: input,
        expected: expectedLabel,
        hint: `Gần đúng (cùng nhóm ${sharedFamily.familyLabel}): bạn ghi “${bestCat.category}”, đáp án gốc là “${expectedLabel}”.`,
      };
    }
  }

  if (bestTargetSim >= 0.58 || matchedExact > 0) {
    const pct = Math.round(Math.max(62, Math.min(90, bestTargetSim * 100)));
    return {
      status: 'close',
      score: pct,
      userText: input,
      expected: expectedLabel,
      hint: `Gần đúng (${pct}%) — đáp án chuẩn là “${expectedLabel}”.`,
    };
  }

  const hint =
    bestCat.category && bestCat.score >= 0.65
      ? `Bạn nhập gần giống “${bestCat.category}”, còn đáp án gốc là “${expectedLabel}”.`
      : `Chưa khớp với đáp án gốc (“${expectedLabel}”).`;

  return {
    status: 'wrong',
    score: Math.round(bestTargetSim * 100),
    userText: input,
    expected: expectedLabel,
    hint,
  };
}

function gradeHighlightsField(item, rawInput) {
  const input = String(rawInput ?? '').trim();
  const targets = item.highlights || [];
  const expectedLabel = targets.join(', ');

  if (!input) {
    return {
      status: 'empty',
      score: 0,
      userText: '',
      expected: expectedLabel,
      matched: [],
      missing: [...targets],
      hint: 'Chưa nhập từ ngữ liên kết.',
    };
  }

  const userSegments = input
    .split(/[,;\n/|]+|\s+[–—-]\s+/)
    .map((s) => normalizeIYVariant(s))
    .filter(Boolean);

  const fullUserNorm = normalizeIYVariant(input);

  const matched = [];
  const missing = [];
  let sumMatchQuality = 0;

  for (const target of targets) {
    const tNorm = normalizeIYVariant(target);
    let bestQ = 0;

    for (const seg of userSegments) {
      if (seg === tNorm) {
        bestQ = 1;
        break;
      }
      // Wrapper or contained phrase (e.g. "điều này" vs "này")
      if (
        (seg.length >= 2 && tNorm.length >= 2) &&
        (seg.includes(tNorm) || tNorm.includes(seg))
      ) {
        const ratio = Math.min(seg.length, tNorm.length) / Math.max(seg.length, tNorm.length);
        bestQ = Math.max(bestQ, Math.max(0.75, ratio));
      }
      const lev = levenshteinSimilarity(seg, tNorm);
      const { f1 } = tokenMetrics(seg, tNorm);
      const sim = Math.max(lev, 0.6 * f1 + 0.4 * lev);
      if (sim >= 0.72) {
        bestQ = Math.max(bestQ, sim);
      }
    }

    // Also allow space-separated highlights without commas (e.g. "Trong vườn trăng Ánh sáng")
    if (bestQ < 0.72 && fullUserNorm.includes(tNorm)) {
      bestQ = 0.95;
    }

    if (bestQ >= 0.72) {
      matched.push(target);
      sumMatchQuality += bestQ;
    } else {
      missing.push(target);
    }
  }

  const recall = targets.length ? sumMatchQuality / targets.length : 0;
  // Precision across comma/line-separated segments when user gave explicit separators
  let precision = 1;
  if (userSegments.length > 1) {
    let validSegs = 0;
    for (const seg of userSegments) {
      const hitsTarget = targets.some((t) => {
        const tn = normalizeIYVariant(t);
        return (
          seg === tn ||
          seg.includes(tn) ||
          tn.includes(seg) ||
          levenshteinSimilarity(seg, tn) >= 0.72
        );
      });
      if (hitsTarget) validSegs++;
    }
    precision = validSegs / userSegments.length;
  }

  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  if (matched.length === targets.length && f1 >= 0.9) {
    return {
      status: 'exact',
      score: 100,
      userText: input,
      expected: expectedLabel,
      matched,
      missing,
      hint: 'Tìm đủ và đúng các từ ngữ liên kết.',
    };
  }

  if (matched.length > 0 && f1 >= 0.4) {
    const pct = Math.round(Math.max(48, Math.min(92, f1 * 100)));
    const hint = missing.length
      ? `Gần đúng (${pct}%): đã trúng ${matched.length}/${targets.length} cụm; còn thiếu “${missing.join('”, “')}”.`
      : `Gần đúng (${pct}%): từ ngữ khớp nhưng còn dư hoặc sai lệch nhẹ cách tách.`;
    return {
      status: 'close',
      score: pct,
      userText: input,
      expected: expectedLabel,
      matched,
      missing,
      hint,
    };
  }

  return {
    status: 'wrong',
    score: Math.round(f1 * 100),
    userText: input,
    expected: expectedLabel,
    matched,
    missing,
    hint: `Chưa khớp với các từ ngữ liên kết gốc (“${expectedLabel}”).`,
  };
}

export function gradeLienKetCau(item, { linkTypeInput, highlightsInput }, allLinkTypes = []) {
  const linkRes = gradeLinkTypeField(item, linkTypeInput, allLinkTypes);
  const hlRes = gradeHighlightsField(item, highlightsInput);

  const score = Math.round(linkRes.score * 0.5 + hlRes.score * 0.5);
  let verdict = 'wrong';
  if (linkRes.status === 'exact' && hlRes.status === 'exact') {
    verdict = 'exact';
  } else if (
    linkRes.status === 'exact' ||
    hlRes.status === 'exact' ||
    linkRes.status === 'close' ||
    hlRes.status === 'close'
  ) {
    verdict = 'close';
  }

  return {
    verdict,
    score,
    fields: {
      linkType: linkRes,
      highlights: hlRes,
    },
  };
}

const ESSAY_ROLE_SIGNALS = {
  boiCanh: ['trong boi canh', 'trong thoi dai', 'trong ky nguyen', 'giua nhip song', 'hien nay', 'ngay nay', 'boi canh'],
  gioiThieu: ['van de', 'de tai', 'chu de', 'thuc trang', 'quan niem', 'tinh trang', 'viec su dung', 'loi song', 'long yeu thuong'],
  khaiQuat: ['tich cuc', 'tieu cuc', 'hai mat', 'ben canh', 'vua', 'nhung cung', 'dang lo ngai', 'bao dong', 'thach thuc', 'song'],
  giaiThich: ['duoc hieu la', 'la hanh vi', 'la tinh cam', 'la su', 'la qua trinh', 'la kha nang', 'la tong hoa', 'la thu', 'la nhung', 'khai niem', 'von la'],
  thucTrang: ['thuc te', 'thuc trang', 'cho thay', 'hien nay', 'nguyen nhan', 'bat nguon', 'xuat phat', 'bo phan', 'nhieu ban', 'khong it', 'dan chung', 'vi du'],
  giaiPhap: ['giai phap', 'khac phuc', 'de khac phuc', 'vi vay', 'vi the', 'do do', 'can phai', 'can tang cuong', 'can day manh', 'can co', 'nha truong', 'gia dinh', 'xa hoi', 'de xuat'],
  yNghia: ['tom lai', 'nhu vay', 'y nghia', 'thoi su', 'cap thiet', 'quan trong', 'gop phan', 'gia tri', 'thiet thuc'],
  baiHoc: ['ban than', 'bai hoc', 'moi sinh vien', 'moi nguoi tre', 'moi ban tre', 'chung ta can', 'moi chung ta', 'tu giac', 'y thuc'],
};

const COHESIVE_DEVICES = [
  'Tuy nhiên',
  'Bên cạnh đó',
  'Trước hết',
  'Ngoài ra',
  'Vì vậy',
  'Vì thế',
  'Do đó',
  'Từ đó',
  'Bởi lẽ',
  'Không chỉ',
  'Mà còn',
  'Thực tế cho thấy',
  'Tóm lại',
  'Như vậy',
  'Chính vì thế',
  'Mặt khác',
  'Song',
  'Hơn thế nữa',
  'Chẳng hạn',
  'Ví dụ',
  'Nhưng',
  'Đồng thời',
  'Ngược lại',
  'Qua đó',
  'Trên thực tế',
  'Nguyên nhân',
  'Để khắc phục',
];

const CLOSING_MARKERS = [
  'tom lai',
  'nhu vay',
  'ket lai',
  'co the thay',
  'y nghia',
  'thoi su',
  'bai hoc',
  'ban than',
  'moi sinh vien',
  'moi nguoi tre',
  'moi ban tre',
  'chung ta can',
  'moi chung ta',
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasTerm(normText, rawTerm) {
  const t = cleanText(rawTerm);
  if (!t || !normText) return false;
  if (t.includes(' ')) {
    return new RegExp(`(?:^| )${escapeRegex(t)}(?: |$)`).test(normText);
  }
  return new RegExp(`(?:^| )${escapeRegex(t)}(?: |$)`).test(normText);
}

function round1(num) {
  return Math.round(num * 10) / 10;
}

export function computeEssayStats(rawText) {
  const trimmed = String(rawText ?? '').trim();
  if (!trimmed) {
    return {
      wordCount: 0,
      estimatedLines: 0,
      paragraphCount: 0,
      sentenceCount: 0,
      hasBulletList: false,
      sentences: [],
    };
  }
  const paragraphs = trimmed.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const words = trimmed.split(/\s+/).filter(Boolean);
  const sentences = trimmed
    .split(/[.!?…]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const hasBulletList = /^\s*(?:[-*•–]|\d+[.)])\s+/m.test(trimmed);

  return {
    wordCount: words.length,
    estimatedLines: Math.max(1, Math.round(words.length / 14)),
    paragraphCount: paragraphs.length,
    sentenceCount: sentences.length,
    hasBulletList,
    sentences,
  };
}

export function gradeNghiLuan(item, rawText) {
  const trimmed = String(rawText ?? '').trim();
  const stats = computeEssayStats(trimmed);

  if (!trimmed) {
    const missingItems = (item.rubricItems || []).map((r) => ({
      group: 'Nội dung',
      label: r.label,
      advice: r.missingAdvice,
    }));
    return {
      verdict: 'wrong',
      rankLabel: 'Chưa viết bài',
      totalScore: 0,
      scores: { structure: 0, content: 0, presentation: 0 },
      stats: { ...stats, connectorsUsed: [] },
      checklist: (item.rubricItems || []).map((r) => ({
        key: r.key,
        part: r.part,
        label: r.label,
        weight: r.weight,
        earned: 0,
        status: 'missing',
        missingAdvice: r.missingAdvice,
      })),
      missingItems: [
        {
          group: 'Cấu trúc',
          label: 'Chưa có bài viết',
          advice: 'Hãy viết một đoạn văn hoàn chỉnh dài khoảng 10–15 dòng theo dàn ý 3 phần.',
        },
        ...missingItems,
      ],
      presentationNotes: ['Chưa có nội dung để đánh giá trình bày.'],
      topicRelevant: false,
    };
  }

  const normFull = cleanText(trimmed);
  const { sentences } = stats;
  const openSlice =
    sentences.length >= 2
      ? sentences.slice(0, 2).join(' ')
      : trimmed.slice(0, Math.max(40, Math.floor(trimmed.length * 0.28)));
  const closeSlice =
    sentences.length >= 3
      ? sentences.slice(-2).join(' ')
      : trimmed.slice(Math.max(0, Math.floor(trimmed.length * 0.72)));

  const openingNorm = cleanText(openSlice);
  const closingNorm = cleanText(closeSlice);

  const coreKeywords = item.coreKeywords || [];
  const topicRelevant = coreKeywords.some((kw) => hasTerm(normFull, kw));
  const topicInOpening = coreKeywords.some((kw) => hasTerm(openingNorm, kw));

  const missingItems = [];

  if (!topicRelevant) {
    missingItems.push({
      group: 'Nội dung',
      label: 'Lạc đề / chưa bám sát chủ đề',
      advice: `Bài viết chưa nhắc tới các từ khoá trọng tâm của đề “${item.topic}”. Hãy kiểm tra lại xem bạn có đang viết đúng đề này không.`,
    });
  }

  // 1. Evaluate Nội dung (4.0 điểm) across 8 topic-specific rubricItems
  let rawContentSum = 0;
  const checklist = (item.rubricItems || []).map((r) => {
    const signals = ESSAY_ROLE_SIGNALS[r.key] || [];
    const scopeNorm = r.part === 'moDoan' ? openingNorm : r.part === 'ketLuan' ? closingNorm : normFull;
    const kwHits = (r.keywords || []).filter((kw) => kw !== 'la' && hasTerm(scopeNorm, kw)).length;
    const bareLaHit = (r.keywords || []).includes('la') && hasTerm(scopeNorm, 'la');
    const sigHits = signals.filter((s) => hasTerm(scopeNorm, s)).length;

    let status = 'missing';
    let earned = 0;

    if (topicRelevant) {
      if (r.key === 'giaiThich' || r.key === 'baiHoc') {
        if ((kwHits >= 2 && sigHits >= 1) || sigHits >= 2 || (r.key === 'giaiThich' && kwHits >= 2 && bareLaHit)) {
          status = 'present';
          earned = r.weight;
        } else if ((r.key === 'giaiThich' && (kwHits >= 1 || sigHits >= 1)) || (r.key === 'baiHoc' && sigHits >= 1)) {
          status = 'partial';
          earned = round1(r.weight * 0.5);
        }
      } else if (kwHits >= 2 || (kwHits >= 1 && sigHits >= 1)) {
        status = 'present';
        earned = r.weight;
      } else if (kwHits >= 1 || sigHits >= 2) {
        status = 'partial';
        earned = round1(r.weight * 0.5);
      }
    }

    rawContentSum += earned;
    return {
      key: r.key,
      part: r.part,
      label: r.label,
      weight: r.weight,
      earned,
      status,
      missingAdvice: r.missingAdvice,
    };
  });

  let contentScore = round1(Math.min(4, rawContentSum));
  if (!topicRelevant) {
    contentScore = Math.min(0.5, contentScore);
  }

  // 2. Evaluate Cấu trúc (3.0 điểm): Nêu vấn đề (1đ) + Triển khai (1đ) + Kết luận (1đ)
  const moItems = checklist.filter((c) => c.part === 'moDoan');
  const moInOpening = (item.rubricItems || [])
    .filter((r) => r.part === 'moDoan')
    .filter((r) => (r.keywords || []).some((kw) => hasTerm(openingNorm, kw))).length;

  let openScore = 0;
  if (topicRelevant && topicInOpening && moInOpening >= 2) {
    openScore = 1;
  } else if (topicRelevant && (topicInOpening || moInOpening >= 1 || moItems.some((c) => c.status !== 'missing'))) {
    openScore = 0.5;
    missingItems.push({
      group: 'Cấu trúc',
      label: 'Nêu vấn đề (câu mở đoạn) chưa thật rõ',
      advice: 'Câu mở đoạn cần nêu trực tiếp bối cảnh, tên chủ đề và khái quát tính hai mặt ngay 1–2 câu đầu.',
    });
  } else {
    missingItems.push({
      group: 'Cấu trúc',
      label: 'Thiếu phần Nêu vấn đề (mở đoạn)',
      advice: 'Cần bổ sung câu mở đoạn dẫn dắt bối cảnh và giới thiệu trực diện chủ đề của đề bài.',
    });
  }

  const trienItems = checklist.filter((c) => c.part === 'trienKhai');
  const trienWeighted = trienItems.reduce(
    (acc, c) => acc + (c.status === 'present' ? 1 : c.status === 'partial' ? 0.5 : 0),
    0
  );
  const trienRatio = trienItems.length ? trienWeighted / trienItems.length : 0;
  let bodyScore = 0;
  if (trienRatio >= 0.9) bodyScore = 1;
  else if (trienRatio >= 0.6) bodyScore = 0.75;
  else if (trienRatio >= 0.3) bodyScore = 0.5;
  else if (trienRatio > 0) bodyScore = 0.25;

  if (bodyScore < 1) {
    const missingBodyLabels = trienItems.filter((c) => c.status !== 'present').map((c) => c.label);
    if (missingBodyLabels.length) {
      missingItems.push({
        group: 'Cấu trúc',
        label: 'Triển khai vấn đề chưa đủ 3 bước',
        advice: `Phần thân đoạn nên đủ Giải thích → Thực trạng & nguyên nhân → Giải pháp (đang thiếu/yếu: ${missingBodyLabels.join('; ')}).`,
      });
    }
  }

  const ketItems = checklist.filter((c) => c.part === 'ketLuan');
  const hasClosingMarker = CLOSING_MARKERS.some((m) => hasTerm(closingNorm, m));
  const ketHitsInClosing = (item.rubricItems || [])
    .filter((r) => r.part === 'ketLuan')
    .filter((r) => (r.keywords || []).some((kw) => hasTerm(closingNorm, kw))).length;

  let closeScore = 0;
  if (topicRelevant && hasClosingMarker && ketHitsInClosing >= 1 && ketItems.some((c) => c.status === 'present')) {
    closeScore = 1;
  } else if (hasClosingMarker || ketHitsInClosing >= 1 || ketItems.some((c) => c.status !== 'missing')) {
    closeScore = 0.5;
    missingItems.push({
      group: 'Cấu trúc',
      label: 'Kết luận chưa trọn vẹn',
      advice: '1–2 câu cuối nên dùng từ chốt (“Tóm lại,…”) để nêu cả ý nghĩa thời sự lẫn bài học cho bản thân.',
    });
  } else {
    missingItems.push({
      group: 'Cấu trúc',
      label: 'Thiếu phần Kết luận',
      advice: 'Cần bổ sung câu kết luận khép lại đoạn văn: khẳng định ý nghĩa chủ đề và rút ra bài học cho bản thân.',
    });
  }

  const structureScore = round1(openScore + bodyScore + closeScore);

  // Add every missing/partial content rubric item explicitly
  for (const c of checklist) {
    if (c.status === 'missing') {
      missingItems.push({
        group: 'Nội dung',
        label: `Thiếu ý: ${c.label}`,
        advice: c.missingAdvice,
      });
    } else if (c.status === 'partial') {
      missingItems.push({
        group: 'Nội dung',
        label: `Ý chưa sâu: ${c.label}`,
        advice: `Mới đề cập lướt qua — ${c.missingAdvice}`,
      });
    }
  }

  // 3. Evaluate Trình bày (3.0 điểm): Hình thức 1 đoạn & 10-15 dòng (1đ) + Liên kết (1đ) + Chính tả/Câu (1đ)
  const presentationNotes = [];

  let formatScore = 1;
  if (stats.paragraphCount > 1 || stats.hasBulletList) {
    formatScore -= 0.5;
    const msg = stats.hasBulletList
      ? 'Đang dùng gạch đầu dòng/đánh số; đoạn văn nghị luận phải viết liền mạch thành một đoạn văn.'
      : `Đang tách thành ${stats.paragraphCount} đoạn; quy định yêu cầu viết trong 1 đoạn văn duy nhất.`;
    presentationNotes.push(msg);
    missingItems.push({
      group: 'Trình bày',
      label: 'Sai hình thức 1 đoạn văn liền mạch',
      advice: msg,
    });
  } else {
    presentationNotes.push('Đảm bảo hình thức viết liền mạch trong 1 đoạn văn duy nhất.');
  }

  if (stats.wordCount < 80 || stats.wordCount > 330) {
    formatScore -= 0.5;
    const msg = `Dung lượng khoảng ~${stats.estimatedLines} dòng (${stats.wordCount} từ), lệch nhiều so với chuẩn 10–15 dòng (~130–240 từ).`;
    presentationNotes.push(msg);
    missingItems.push({
      group: 'Trình bày',
      label: 'Dung lượng chưa đạt chuẩn 10–15 dòng',
      advice: msg,
    });
  } else if (stats.wordCount < 120 || stats.wordCount > 270) {
    formatScore -= 0.25;
    const msg = `Dung lượng khoảng ~${stats.estimatedLines} dòng (${stats.wordCount} từ), nên điều chỉnh gọn trong khoảng 10–15 dòng (~130–240 từ).`;
    presentationNotes.push(msg);
    missingItems.push({
      group: 'Trình bày',
      label: 'Dung lượng hơi ngắn hoặc hơi dài',
      advice: msg,
    });
  } else {
    presentationNotes.push(`Dung lượng hợp lý (~${stats.estimatedLines} dòng, ${stats.wordCount} từ).`);
  }
  formatScore = Math.max(0, round1(formatScore));

  const connectorsUsed = COHESIVE_DEVICES.filter((d) => hasTerm(normFull, d));
  let linkScore = 0;
  if (connectorsUsed.length >= 3 && stats.sentenceCount >= 5) {
    linkScore = 1;
    presentationNotes.push(`Liên kết câu mạch lạc (${connectorsUsed.slice(0, 4).join(', ')}…).`);
  } else if (connectorsUsed.length >= 1 && stats.sentenceCount >= 3) {
    linkScore = 0.6;
    const msg = 'Có sử dụng từ nối nhưng còn ít; nên dùng thêm phép nối/thế (Tuy nhiên, Bên cạnh đó, Vì vậy, Tóm lại) để lập luận chặt hơn.';
    presentationNotes.push(msg);
    missingItems.push({
      group: 'Trình bày',
      label: 'Liên kết câu còn đơn điệu',
      advice: msg,
    });
  } else {
    linkScore = stats.wordCount >= 20 ? 0.25 : 0;
    const msg = 'Thiếu từ ngữ liên kết câu và chia câu chưa rõ ràng (nên viết ít nhất 5 câu có từ nối chuyển ý).';
    presentationNotes.push(msg);
    missingItems.push({
      group: 'Trình bày',
      label: 'Thiếu liên kết câu giữa các ý',
      advice: msg,
    });
  }

  let grammarScore = 1;
  const letterChars = trimmed.match(/\p{L}/gu) || [];
  const accentedChars = trimmed.match(/[^\x00-\x7F]/g) || [];
  if (stats.wordCount >= 15 && letterChars.length > 0 && accentedChars.length / letterChars.length < 0.08) {
    grammarScore -= 0.5;
    const msg = 'Bài viết thiếu dấu tiếng Việt; cần gõ đầy đủ dấu chuẩn chính tả.';
    presentationNotes.push(msg);
    missingItems.push({ group: 'Trình bày', label: 'Thiếu dấu tiếng Việt', advice: msg });
  }

  const teencodeMatches = trimmed.match(/(?<!\p{L})(ko|dc|đc|cx|mik|mk|ngta|hok|ntn|bh|ck|vk)(?!\p{L})/giu);
  if (teencodeMatches && teencodeMatches.length) {
    grammarScore -= 0.25;
    const uniqueTeen = [...new Set(teencodeMatches.map((x) => x.toLowerCase()))].join(', ');
    const msg = `Phát hiện từ viết tắt / teencode (${uniqueTeen}); cần sửa sang tiếng Việt chuẩn mực.`;
    presentationNotes.push(msg);
    missingItems.push({ group: 'Trình bày', label: 'Dùng từ viết tắt / teencode', advice: msg });
  }

  if (!/[.!?…]["”']?$/.test(trimmed)) {
    grammarScore -= 0.25;
    const msg = 'Cuối đoạn văn còn thiếu dấu chấm kết thúc câu.';
    presentationNotes.push(msg);
    missingItems.push({ group: 'Trình bày', label: 'Thiếu dấu kết thúc câu', advice: msg });
  }

  const badPunct = /\s+[.,;:?!]/.test(trimmed) || /[.!?]\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/.test(trimmed);
  if (badPunct) {
    grammarScore -= 0.25;
    const msg = 'Có lỗi khoảng trắng trước dấu câu hoặc chưa viết hoa đầu câu sau dấu chấm.';
    presentationNotes.push(msg);
    missingItems.push({ group: 'Trình bày', label: 'Lỗi dấu câu / viết hoa đầu câu', advice: msg });
  }

  const dupWordMatch = trimmed.match(/(?<!\p{L})(\p{L}{2,})\s+\1(?!\p{L})/iu);
  const hasRunOn = sentences.some((s) => s.split(/\s+/).filter(Boolean).length > 65);
  if (dupWordMatch || hasRunOn) {
    grammarScore -= 0.25;
    const msg = dupWordMatch
      ? `Phát hiện lỗi lặp từ liên tiếp (“${dupWordMatch[0]}”).`
      : 'Có câu quá dài (trên 65 từ không ngắt câu), dễ gây rối mạch lập luận.';
    presentationNotes.push(msg);
    missingItems.push({ group: 'Trình bày', label: 'Lỗi lặp từ hoặc câu quá dài', advice: msg });
  }

  grammarScore = Math.max(0, round1(grammarScore));
  if (grammarScore === 1) {
    presentationNotes.push('Không phát hiện lỗi chính tả, teencode hay dấu câu cơ bản.');
  }

  const presentationScore = round1(Math.min(3, formatScore + linkScore + grammarScore));
  const totalScore = round1(Math.min(10, structureScore + contentScore + presentationScore));

  let verdict = 'wrong';
  let rankLabel = 'Cần bổ sung ý';
  if (totalScore >= 7.5) {
    verdict = 'exact';
    rankLabel = totalScore >= 9 ? 'Xuất sắc' : 'Tốt';
  } else if (totalScore >= 5.0) {
    verdict = 'close';
    rankLabel = totalScore >= 6.5 ? 'Khá' : 'Trung bình';
  }

  return {
    verdict,
    rankLabel,
    totalScore,
    scores: {
      structure: structureScore,
      content: contentScore,
      presentation: presentationScore,
    },
    stats: {
      ...stats,
      connectorsUsed,
    },
    checklist,
    missingItems,
    presentationNotes,
    topicRelevant,
  };
}

