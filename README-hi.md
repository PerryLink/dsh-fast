# dsh-fast

[![npm](https://img.shields.io/npm/v/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fast/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fast/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fast?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fast?ref=badge)

**देखें कि कोई सेशन वास्तव में कहाँ धीमा पड़ा — एक ही स्क्रीन पर विलंबता, संदर्भ बजट और कैश हिट दर।**
*DeepSeek Harness के लिए केवल-पठन प्रदर्शन निदान: `/fast` और `fast_report` के माध्यम से सेशन लोड समय, स्पिल हिट, कॉम्पैक्शन गिनती, संदर्भ-इंजेक्शन टोकन हिस्सा और LLM कैश हिट दर, जो मॉडल पथ से बाहर एसिंक सैंपलिंग के साथ `dsh_fast` में सहेजे जाते हैं।*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (सत्यापित `v0.4.0-rc.1`) · Node `>=24.9.0 <25 || >=26.13.1` · Apache-2.0 · सामुदायिक प्लगइन, DeepSeek से संबद्ध नहीं · [简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **19,594** (2026-08-17 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-08-17:2026-12-21/dsh-fast); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![Real DSH Web UI screenshot showing the expanded fast_report tool-result card](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## अवलोकन

जब कोई लंबा सेशन धीमा हो जाता है या टोकन खर्च बढ़ जाता है, तो यह शायद ही स्पष्ट होता है कि अड़चन सेशन रिस्टोर समय, स्पिल हुए टूल आउटपुट, बार-बार होने वाले कॉम्पैक्शन, बड़े सिस्टम प्रॉम्प्ट या LLM प्रॉम्प्ट कैशिंग को तोड़ने वाले प्रीफ़िक्स ड्रिफ्ट के कारण है। `dsh-fast` बिना किसी वॉटरफ़ॉल हुक और शून्य आउटबाउंड नेटवर्क कॉल के O(1) समय में सेशन इवेंट को समेकित करता है, तथा सीमा-आधारित सुझावों के साथ `/fast` और `fast_report` के माध्यम से ऑन-डिमांड निदान रिपोर्ट दिखाता है।

## त्वरित शुरुआत

### 1. प्लगइन इंस्टॉल करें

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. लाइव सेशन प्रदर्शन जाँचें

प्रोफ़ाइल पुनरारंभ करने के बाद, किसी भी सेशन में स्लैश कमांड चलाएँ:

```text
/fast
```

या पिछले 5 सहेजे गए स्नैपशॉट देखें:

```text
/fast --history 5
```

आप मशीन-पठनीय JSON निदान के लिए एजेंट से `fast_report` टूल कॉल करने को भी कह सकते हैं।

## मुख्य क्षमताएँ

- **पाँच-खंड निदान रिपोर्ट**: सेशन लोड (`open` / `restore` विलंबता), ह्यूरिस्टिक स्पिल गिनती, कॉम्पैक्शन योग (मैन्युअल बनाम स्वचालित और शैडो टोकन), संदर्भ मात्रा व सिस्टम प्रॉम्प्ट विभाजन, और LLM कैश हिट दर (इनपुट, कैश रीड, कैश राइट, आउटपुट, हिट दर) का विवरण देती है।
- **सीमा-आधारित सुझाव**: सबसे प्रभावी सुधार को उजागर करने के लिए सिस्टम प्रॉम्प्ट टोकन, टूल स्कीमा टोकन, सतह टोकन, कैश हिट दर न्यूनतम सीमा और कॉम्पैक्शन गिनती के कॉन्फ़िगर करने योग्य बजट का मूल्यांकन करता है।
- **मॉडल हॉट पाथ से बाहर**: O(1) मेमोरी में `session/created`, `session/event`, और `session/disposed` को समेकित करता है और टर्न या टूल कॉल को अवरुद्ध किए बिना `60s` एसिंक टाइमर पर `dsh_fast` में स्नैपशॉट सहेजता है।
- **सीमित इतिहास प्रवृत्ति**: डिफ़ॉल्ट रूप से प्रति सेशन अधिकतम `20` स्नैपशॉट रखता है ताकि `/fast --history [n]` समय के साथ संदर्भ वृद्धि और कैश हिट दर को ट्रैक कर सके।

## यह कैसे काम करता है

![dsh-fast architecture: read-only session event folding, async dsh_fast persistence, and /fast + fast_report rendering](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` अनुरोध-अवरोधक मिडलवेयर पंजीकृत किए बिना `session/created`, `session/event`, और `session/disposed` में O(1) इन-मेमोरी संचायक बनाए रखता है।
2. एक बैकग्राउंड टाइमर प्रत्येक `sampling.snapshotIntervalMs` (डिफ़ॉल्ट `60000 ms`) पर स्थानीय `dsh_fast` स्टोरेज डोमेन में सीमित स्नैपशॉट सहेजता है और इतिहास को `sampling.maxHistorySamples` (डिफ़ॉल्ट `20`) तक सीमित रखता है।
3. `/fast` या `fast_report` चलाने पर लाइव संचायक को सहेजे गए इतिहास के साथ जोड़ा जाता है और रिपोर्ट व सुझाव दिखाने के लिए कॉन्फ़िगर की गई सीमाओं का मूल्यांकन किया जाता है।

## कमांड, टूल और UI

| सतह | प्रकार | उद्देश्य |
|---|---|---|
| `/fast` | स्लैश कमांड | वर्तमान सेशन के लिए पाँच-खंड निदान रिपोर्ट और सुझाव रेंडर करें |
| `/fast --history [n]` | स्लैश कमांड | वर्तमान सेशन के नवीनतम `n` सहेजे गए प्रदर्शन स्नैपशॉट की तुलना करें |
| `fast_report` | मॉडल टूल (बिना तर्क) | संरचित JSON निदान लौटाएँ ताकि एजेंट अपने स्वयं के संदर्भ और कैश स्वास्थ्य की जाँच कर सके |

## कॉन्फ़िगरेशन

नीचे दी गई तालिका 7 सबसे सामान्य सेटिंग्स सूचीबद्ध करती है। सभी 11 कुंजियों और डिफ़ॉल्ट के लिए [docs/configuration.md](docs/configuration.md) देखें।

| कुंजी | प्रकार | डिफ़ॉल्ट | विवरण |
|---|---|---|---|
| `enabled` | `boolean` | `true` | निदान सैंपलिंग के लिए मुख्य टॉगल |
| `privacy.includeCwd` | `boolean` | `false` | सहेजे गए स्नैपशॉट और रिपोर्ट में वर्तमान कार्यशील डायरेक्टरी शामिल करें (डिफ़ॉल्ट रूप से बंद) |
| `sampling.snapshotIntervalMs` | `number` | `60000` | `dsh_fast` में एसिंक स्नैपशॉट सहेजने का अंतराल (ms) |
| `sampling.maxHistorySamples` | `number` | `20` | प्रति सेशन रखे जाने वाले अधिकतम ऐतिहासिक स्नैपशॉट |
| `thresholds.systemPromptTokens` | `number` | `20000` | सिस्टम प्रॉम्प्ट टोकन आकार के लिए चेतावनी सीमा |
| `thresholds.surfaceTokens` | `number` | `60000` | प्रति-अनुरोध दृश्य संदर्भ टोकन के लिए चेतावनी सीमा |
| `spill.detectSpilledResults` | `boolean` | `true` | बड़े स्पिल हुए टूल परिणामों की ह्यूरिस्टिक पहचान सक्षम करें |

## सुरक्षा सीमाएँ, अनुमतियाँ और ज्ञात सीमाएँ

- **केवल स्थानीय, शून्य नेटवर्क**: कोई नेटवर्क अनुमति घोषित नहीं करता और होस्ट के बाहर कुछ नहीं भेजता। स्थानीय डायरेक्टरी पथ सहेजने से बचने के लिए `privacy.includeCwd` डिफ़ॉल्ट रूप से `false` है। [PRIVACY.md](PRIVACY.md) और [SECURITY.md](SECURITY.md) देखें।
- **घोषित अनुमतियाँ**: `session:read`, `session:write` (`dsh_fast` स्टोरेज डोमेन के लिए), और `native-code:none` का उपयोग करता है।
- **होस्ट प्रॉम्प्ट समूहन**: इस होस्ट पर, `skills` और `AGENTS.md` सिस्टम प्रॉम्प्ट के अंदर एक साथ जोड़े जाते हैं और केवल-पठन सेशन इवेंट से अलग टोकन बकेट में विभाजित नहीं किए जा सकते।
- **ह्यूरिस्टिक स्पिल पहचान**: स्पिल परिणाम गिनती एक प्रलेखित ह्यूरिस्टिक का उपयोग करती है और सटीक कर्नेल काउंटर के बजाय दिशात्मक संकेतक के रूप में कार्य करती है।
- **`/fast` कमांड नाम चेतावनी**: यदि आपके क्लाइंट का `commandUi` पहले से अंतर्निहित `/fast` शॉर्टकट पंजीकृत करता है, तो ऑटोकम्प्लीट टकरा सकता है; विकल्प के रूप में सीधे `fast_report` टूल कॉल करें।

## संगतता

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`।
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`।
- **Cordis / Schemastery**: `@deepseek-ai/cordis ^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery ^3.18.4 || ~3.20.0-alpha.3`।
- **शुद्ध JavaScript**: शून्य नेटिव ऐडऑन; Linux, macOS और Windows पर चलता है।

## एक्सटेंशन और उन्नत उपयोग

- **कस्टम संदर्भ बजट**: बड़े मोनोरेपो या भारी MCP सेटअप के लिए शोर भरी चेतावनियाँ कम करने हेतु `thresholds.systemPromptTokens`, `thresholds.toolSchemaTokens`, या `thresholds.surfaceTokens` बढ़ाएँ।
- **एजेंट स्व-जाँच**: लंबे समय तक चलने वाले एजेंटों को माइलस्टोन सीमाओं पर `fast_report` कॉल करने का निर्देश दें ताकि कम `cacheHitRateFloor` या अधिक `compactionShadowTokens` समय रहते सामने आएँ।

## अक्सर पूछे जाने वाले प्रश्न

**क्या `dsh-fast` प्रतिक्रियाओं को धीमा करता है या अतिरिक्त टोकन खर्च करता है?**
नहीं। इवेंट समेकन और स्नैपशॉट संग्रहण मॉडल हॉट पाथ से बाहर एसिंक्रोनस रूप से चलते हैं; टोकन केवल तभी उपयोग होते हैं जब मॉडल स्पष्ट रूप से `fast_report` कॉल करता है।

**रिपोर्ट में `skills` और `AGENTS.md` अलग-अलग क्यों नहीं दिखाए जाते?**
वर्तमान DeepSeek Harness होस्ट केवल-पठन सेशन इवेंट उत्सर्जित करने से पहले दोनों को सिस्टम प्रॉम्प्ट में मर्ज कर देता है, इसलिए `dsh-fast` उन्हें सिस्टम प्रॉम्प्ट वॉल्यूम के तहत एक साथ रिपोर्ट करता है।

**`dsh-fast` और `dsh-observe` में क्या अंतर है?**
दोनों एक-दूसरे के पूरक हैं: `dsh-fast` लाइव सेशन के भीतर त्वरित, स्थानीय, शून्य-कॉन्फ़िग निदान देता है, जबकि `dsh-observe` OTLP और Langfuse बैकएंड पर दीर्घकालिक ट्रेस और मीट्रिक एक्सपोर्ट करता है।

## इकोसिस्टम और इंटरऑपरेबिलिटी

- लाइव स्थानीय सेशन निदान (`/fast`) को दीर्घकालिक OTLP/Langfuse फ़्लीट टेलीमेट्री के साथ जोड़ने के लिए **[dsh-observe](https://github.com/PerryLink/dsh-observe)** के साथ जोड़ें।
- **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** के साथ जोड़ें: जब `fast_report` अधिक `toolSchemaTokens` दिखाए, तो संदर्भ बजट वापस पाने के लिए पैनल में निष्क्रिय MCP सर्वर अक्षम करें।
- सभी 99 PerryLink DSH प्लगइन के पूर्ण कैटलॉग के लिए [docs/family.md](docs/family.md) देखें।

## विकास और लाइसेंस

```sh
pnpm install
pnpm run check
pnpm run build
```

रिलीज़ इतिहास के लिए [CHANGELOG.md](CHANGELOG.md) और तृतीय-पक्ष सूचनाओं के लिए [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) देखें। [Apache-2.0](LICENSE) के तहत लाइसेंस प्राप्त।

<!-- automd:footer -->
<!-- /automd:footer -->
