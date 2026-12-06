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
