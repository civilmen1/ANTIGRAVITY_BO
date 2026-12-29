// Transcripción de codex/fuentes/mezclas-tablas.json, comprobada por la prueba de paridad.
module.exports = {
 "fuentes": {
  "agua_sin_aire": "ACI 211.1-91, métrica; compendio del usuario, tabla 3. UFPS, tabla 2.2 (conversión de lb/yd³), coincide dentro de 3 kg",
  "agua_con_aire": "ACI 211.1-81 rev. 1985, en C. Videla (PUC de Chile), tabla 30",
  "aire": "C. Videla, tabla 30; NSR-10 tabla C.4.4.1 coincide para exposición moderada y extrema",
  "ac": "C. Videla, tabla 25",
  "volumenGrueso": "C. Videla, tabla 32; UFPS, tabla 2.5",
  "densidadFresca": "C. Videla, tabla 35",
  "asentamiento": "C. Videla, tabla 29; UFPS, tabla 2.1"
 },
 "tmn": [
  9.5,
  12.5,
  19,
  25,
  37.5,
  50
 ],
 "agua": {
  "sinAire": {
   "25-50": [
    207,
    199,
    190,
    179,
    166,
    154
   ],
   "75-100": [
    228,
    216,
    205,
    193,
    181,
    169
   ],
   "150-175": [
    243,
    228,
    216,
    202,
    190,
    178
   ]
  },
  "conAire": {
   "25-50": [
    180,
    175,
    165,
    160,
    145,
    140
   ],
   "75-100": [
    200,
    190,
    180,
    175,
    160,
    155
   ],
   "150-175": [
    215,
    205,
    190,
    185,
    170,
    165
   ]
  }
 },
 "aire": {
  "atrapado": [
   3,
   2.5,
   2,
   1.5,
   1,
   0.5
  ],
  "suave": [
   4.5,
   4,
   3.5,
   3,
   2.5,
   2
  ],
  "moderada": [
   6,
   5.5,
   5,
   4.5,
   4.5,
   4
  ],
  "extrema": [
   7.5,
   7,
   6,
   6,
   5.5,
   5
  ]
 },
 "ac": {
  "sinAire": [
   [
    14,
    0.82
   ],
   [
    15,
    0.8
   ],
   [
    20,
    0.7
   ],
   [
    21,
    0.68
   ],
   [
    25,
    0.62
   ],
   [
    28,
    0.57
   ],
   [
    30,
    0.55
   ],
   [
    35,
    0.48
   ],
   [
    40,
    0.43
   ],
   [
    42,
    0.41
   ],
   [
    45,
    0.38
   ]
  ],
  "conAire": [
   [
    14,
    0.74
   ],
   [
    15,
    0.71
   ],
   [
    20,
    0.61
   ],
   [
    21,
    0.59
   ],
   [
    25,
    0.53
   ],
   [
    28,
    0.48
   ],
   [
    30,
    0.46
   ],
   [
    35,
    0.4
   ]
  ]
 },
 "mf": [
  2.4,
  2.6,
  2.8,
  3.0
 ],
 "volumenGrueso": [
  [
   0.5,
   0.48,
   0.46,
   0.44
  ],
  [
   0.59,
   0.57,
   0.55,
   0.53
  ],
  [
   0.66,
   0.64,
   0.62,
   0.6
  ],
  [
   0.71,
   0.69,
   0.67,
   0.65
  ],
  [
   0.75,
   0.73,
   0.71,
   0.69
  ],
  [
   0.78,
   0.76,
   0.74,
   0.72
  ]
 ],
 "densidadFresca": {
  "sinAire": [
   2280,
   2310,
   2345,
   2380,
   2410,
   2445
  ],
  "conAire": [
   2200,
   2230,
   2275,
   2290,
   2350,
   2345
  ]
 },
 "exposicion": {
  "F0": [
   null,
   17
  ],
  "F1": [
   0.45,
   31
  ],
  "F2": [
   0.45,
   31
  ],
  "F3": [
   0.45,
   31
  ],
  "S0": [
   null,
   17
  ],
  "S1": [
   0.5,
   28
  ],
  "S2": [
   0.45,
   31
  ],
  "S3": [
   0.45,
   31
  ],
  "P0": [
   null,
   17
  ],
  "P1": [
   0.5,
   28
  ],
  "C0": [
   null,
   17
  ],
  "C1": [
   0.5,
   17
  ],
  "C2": [
   0.4,
   35
  ]
 },
 "factorEnsayos": [
  [
   15,
   1.16
  ],
  [
   20,
   1.08
  ],
  [
   25,
   1.03
  ],
  [
   30,
   1.0
  ]
 ],
 "cbh": {
  "medias": [
   1.5,
   2.0
  ],
  "buenas": [
   1.35,
   1.5
  ],
  "muyBuenas": [
   1.2,
   1.0
  ]
 },
 "asentamientoRecomendado": {
  "Zapatas y muros de cimentación armados": [
   20,
   80
  ],
  "Zapatas sin armar y muros de subestructura": [
   20,
   80
  ],
  "Vigas y muros armados": [
   20,
   100
  ],
  "Columnas": [
   20,
   100
  ],
  "Pavimentos y losas": [
   20,
   80
  ],
  "Hormigón masivo": [
   20,
   80
  ]
 }
};

// NSR-10 C.4.3.1, pp. 74 y 76. Se admite en S1 la clase superior S2.
module.exports.durabilidad = {
  portland: ['I', 'II', 'III', 'V'],
  moderada: ['II', 'IP(MS)', 'IS(MS)', 'MS'],
  alta: ['V', 'IP(HS)', 'IS(HS)', 'HS'],
  cloruros: { C0: 1, C1: 0.30, C2: 0.15, preesforzado: 0.06 },
  c3a: { S1: 8, S2: 5 },
  // C.4.4.1, p. 77. Los valores por TMN ya están en aire.
  tolerancia: 1.5,
  // C.4.4.2 y C.4.5.1, p. 78.
  adiciones: { puzolana: 25, escoria: 50, humo: 10, total: 50, puzolanaHumo: 35 },
  expansion: { S1: { expansion6: 0.10 }, S2: { expansion6: 0.05, expansion12: 0.10 }, S3: { expansion18: 0.10 } },
  // C.5.3.3.2, pp. 85–86.
  probetas: { 100: 3, 150: 2 },
};
