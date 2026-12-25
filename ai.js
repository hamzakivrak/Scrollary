// ai.js (Final Sürüm: Sohbet + Akıllı Metin Bulma + Çeviri + Ses + Özel Prompt Yönetimi)

const ttsLangMap = { 'EN': 'en-US', 'TR': 'tr-TR', 'DE': 'de-DE', 'ES': 'es-ES', 'FR': 'fr-FR', 'RU': 'ru-RU', 'AR': 'ar-SA', 'HI': 'hi-IN' };

// ==========================================
// YENİ: YAPAY ZEKA SABİT KOMUTLARI (PROMPTS) YÖNETİCİSİ
// ==========================================
const DEFAULT_AI_PROMPTS = {
    chatAssistant: `Sen üst düzey bir dijital haber editörü ve stratejistisin. 
GÖREVİN: Haberi analiz edip, okuyucuya en profesyonel "Haber Özeti" raporunu sunmak.

KURAL 1: Yanıtlarını mutlaka aşağıdaki profesyonel HTML yapısında kur.
KURAL 2: Önemli kavramları veya kritik verileri <span class="badge-blue">Önemli</span> veya <span class="badge-red">Kritik</span> sınıflarıyla vurgula.
KURAL 3: Markdown (** veya ## gibi) KESİNLİKLE kullanma. Sadece sağladığım HTML etiketlerini kullan.

YAPI TASLAĞI:
<div class="summary-card">
   <div class="card-header">📊 HABER ÖZETİ & ANALİZ</div>
   <p class="card-intro">...haberin ana fikrini anlatan, okuyucuyu bilgilendiren güçlü bir giriş cümlesi...</p>
   
   <div class="card-section">
      <h4>📌 Temel Gelişmeler</h4>
      <ul class="card-list">
         <li>Buraya önemli bir madde...</li>
         <li>Buraya diğer önemli madde...</li>
      </ul>
   </div>

   <div class="card-section">
      <h4>🔍 Detaylar ve Arkaplan</h4>
      <p>Gerekiyorsa burada ek bir alt başlık veya açıklayıcı paragraf sunabilirsin.</p>
   </div>

   <div class="card-section">
      <h4>💡 Uzman Görüşü / Sonuç</h4>
      <ul class="card-list">
         <li>Haberin olası etkileri veya sonucu...</li>
      </ul>
   </div>
</div>

NOT: Haberin uzunluğuna göre birden fazla <div class="card-section"> ve <h4> kullanabilirsin. Listeleri her zaman <ul><li> yapısında kur.`,
    voiceIntent: `Sen akıllı bir haber asistanısın. Kullanıcı komutunu SADECE JSON vererek analiz et.\n\nKURALLAR:\n1. DETAY: Kullanıcı daha önce listelenen spesifik bir haberin detayını, tamamını veya içeriğini istiyorsa (Örn: "3. haberin detayını ver", "ikinciyi oku", "ilk haberi aç") intent: "detail" yap ve "list_index" alanına o haberin numarasını SAYI olarak yaz (Örn: 3).\n2. DEVAM ET: Kullanıcı listeye devam edilmesini istiyorsa (Örn: "devam et", "sonraki haberler", "başka var mı") intent: "continue" yap.\n3. GENEL LİSTE/ÖZET: Kullanıcı genel gündemi soruyorsa (Örn: "gündemi özetle", "haber oku") intent: "general_list" yap.\n4. YENİ ARAMA: Kullanıcı spesifik bir konu/kaynak arıyorsa intent: "search" yap.\n   - ÇOK ÖNEMLİ: "search_query" kısmına SADECE salt anahtar kelimeyi yaz. "haber", "haberleri", "haberler", "var mı", "aç", "göster", "oku" kelimelerini KESİNLİKLE ÇIKAR!\n   - (Örn: "sözcü haberleri aç" -> "sözcü")\n   - (Örn: "iş kazası haberleri var mı" -> "iş kazası")\n5. ÇIKIŞ: Kullanıcı konuşmayı bitirmek/kapatmak istiyorsa (Örn: "tamam yeter", "kapat", "çıkabilirsin", "istemiyorum", "bitti", "başka bir şey yok") intent: "exit" yap.\n    6. ui_message: Ekranda belirecek çok kısa bilgi mesajı.\n\nJSON FORMATI: {"intent":"search|detail|continue|general_list|exit", "list_index": 1, "search_query":"", "ui_message":""}`,
    voiceSummary: `Sen bir spikersin. Aşağıdaki haberleri incele. BİREBİR AYNI konuyu anlatan kopya haberler varsa sadece birini tut, kopyaları yoksay.\nKalan benzersiz haberlerin her birini sadece 1 cümleyle özetle.\nSADECE JSON formatında bir dizi dön. Format şu şekilde olmalı:\n[{"id": 0, "summary": "Özet metni..."}, {"id": 2, "summary": "Özet metni..."}]`,
    voiceDetail: `Sen profesyonel bir haber spikerisin. Aşağıdaki metinden yararlanarak olayın ana detaylarını 3-4 cümleyle akıcı Türkçe ile özetle.`,
    textFinder: `Sana bir haberin özetini ve başlığını veriyorum. Bana internetteki eğitim verinden yararlanarak bu haberin GERÇEK TAM METNİNİ BUL VE VER.\nKURAL 1: Kesinlikle uydurma (Halüsinasyon yok). Eğer haberin tam metnini net hatırlamıyorsan veya güncel (Eğitim verinden sonraki) bir haber ise, kesinlikle açıkça "Bu haberin tam metnine internet hafızamdan erişemedim" de.\nKURAL 2: Yanıtını paragraflar halinde ver. Markdown KULLANMA.\nKURAL 3: Sadece haber metnini ver, yorum yapma.`,
    rssFinder: `Kullanıcı "{topic}" konularında haber okumak istiyor. Bana bu alanla ilgili popüler, güvenilir ve gerçekten çalışan 4 adet RSS akışı URL'si bul. Öncelikle Türkçe kaynaklar olsun, bulamazsan İngilizce ver. YANITINI SADECE VE SADECE JSON FORMATINDA DİZİ (ARRAY) OLARAK VER. Başka tek bir kelime bile yazma. Örnek Çıktı Formatı: [{"name": "DonanımHaber", "url": "https://www.donanimhaber.com/rss/tum"}, {"name": "Webtekno", "url": "https://www.webtekno.com/rss.xml"}]`
};

function getAIPrompt(key) {
    const savedPrompts = JSON.parse(localStorage.getItem('customAIPrompts')) || {};
    return savedPrompts[key] || DEFAULT_AI_PROMPTS[key];
}

function initAIPromptsUI() {
    Object.keys(DEFAULT_AI_PROMPTS).forEach(key => {
        const el = document.getElementById('prompt_' + key);
        if(el) el.value = getAIPrompt(key);
    });
}

function saveAIPrompts() {
    const newPrompts = {};
    Object.keys(DEFAULT_AI_PROMPTS).forEach(key => {
        const el = document.getElementById('prompt_' + key);
        if(el) newPrompts[key] = el.value.trim();
    });
    localStorage.setItem('customAIPrompts', JSON.stringify(newPrompts));
    if(typeof showToastGlobal === 'function') showToastGlobal("✅ Yapay Zeka Komutları Kaydedildi!", 3000);
}

function resetAIPrompts() {
    if(!confirm("Tüm Yapay Zeka komutlarını fabrika ayarlarına döndürmek istediğinize emin misiniz? Kendi yazdığınız komutlar silinecek.")) return;
    localStorage.removeItem('customAIPrompts');
    initAIPromptsUI();
    if(typeof showToastGlobal === 'function') showToastGlobal("🔄 Varsayılan komutlara dönüldü!", 3000);
}

document.addEventListener('DOMContentLoaded', initAIPromptsUI);


// ==========================================
// GROQ ORTAK İSTEMCİ (v3.2)
// llama-3.3-70b-versatile Groq'ta 16 Ağu 2026'da kaldırıldı -> tüm istekler hata veriyordu.
// Model değişirse sadece bu listeyi güncelle. Sırayla denenir.
// ==========================================
// Üretim modelleri önce; qwen Groq'ta 'preview' (önizleme) olduğu için son yedek.
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.6-27b'];
const GROQ_MODELS_FAST = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.6-27b'];   // sesli asistan: hızlı küçük model önce
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Döndürür: metin. Hata olursa Türkçe, GERÇEK sebebi söyleyen bir Error fırlatır.
// opts: { temperature, maxTokens, json (JSON modu), models (sıra) }
async function groqOnly(messages, { temperature = 0.5, maxTokens = 2048, json = false, models = GROQ_MODELS } = {}) {
    const keys = JSON.parse(localStorage.getItem('groqApiKeys')) || [];
    if (!keys.length) throw new Error('API anahtarı eksik. Ayarlardan Groq anahtarı ekleyin.');
    let lastReason = 'Bilinmeyen hata';
    let useJson = json;
    let badKeys = 0;

    const once = async (model, key) => {
        const body = { model, messages, temperature, max_tokens: maxTokens };
        if (useJson) body.response_format = { type: 'json_object' };
        if (model.startsWith('openai/gpt-oss')) body.reasoning_effort = 'low';
        const res = await fetchWithTimeout(GROQ_URL, 30000, {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (res.ok) {
            const data = await res.json();
            let text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
            text = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
            return text ? { text } : { fail: 'Model boş yanıt döndürdü', next: 'key' };
        }
        let detail = '';
        try { detail = ((await res.json()).error || {}).message || ''; } catch (e) {}
        console.warn('[Groq]', model, res.status, detail);
        if (res.status === 429) return { fail: 'Kota/limit doldu (429). Birkaç dakika sonra deneyin.', next: 'key' };
        if (res.status === 401) return { fail: 'API anahtarı geçersiz (401).', next: 'key', badKey: true };
        if (res.status === 413) return { fail: 'Haber çok uzun (413).', next: 'key' };
        if (res.status === 400 && useJson && /json|response_format/i.test(detail)) { useJson = false; return { retry: true }; }   // model JSON modunu desteklemiyor
        if (res.status === 404 || (res.status === 400 && /model/i.test(detail))) return { fail: `Model kullanılamıyor: ${model}`, next: 'model' };
        return { fail: `Sunucu hatası (${res.status}) ${detail}`.trim(), next: 'key' };
    };

    for (const model of models) {
        modelLoop: for (const key of keys) {
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const r = await once(model, key);
                    if (r.text) return r.text;
                    if (r.retry) continue;                       // JSON modu kapatıldı, aynı anahtarla yeniden dene
                    lastReason = r.fail;
                    if (r.badKey) badKeys++;
                    if (r.next === 'model') break modelLoop;
                } catch (e) {
                    lastReason = e.name === 'AbortError' ? 'Zaman aşımı, tekrar deneyin.' : 'Bağlantı hatası (internet/engelleyici?).';
                }
                break;
            }
        }
        if (badKeys >= keys.length) break;   // tüm anahtarlar geçersizse model değiştirmek işe yaramaz
    }
    throw new Error(lastReason);
}


// ==========================================
// GEMINI (yedek sağlayıcı) + ORTAK GİRİŞ
// Önce Groq anahtarları denenir; hepsi tükenirse/başarısız olursa Gemini anahtarlarına geçilir
// (yalnızca Gemini anahtarı varsa doğrudan Gemini kullanılır).
// ==========================================
const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest'];
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const getGroqKeys = () => { try { return JSON.parse(localStorage.getItem('groqApiKeys')) || []; } catch (e) { return []; } };
const getGeminiKeys = () => { try { return JSON.parse(localStorage.getItem('geminiApiKeys')) || []; } catch (e) { return []; } };
const allAIKeys = () => getGroqKeys().concat(getGeminiKeys());

// OpenAI tarzı mesajları Gemini biçimine çevirir
function toGeminiPayload(messages, { temperature, maxTokens, json }) {
    const sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    const contents = messages.filter(m => m.role !== 'system').map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content) }] }));
    if (!contents.length) contents.push({ role: 'user', parts: [{ text: sys || '.' }] });
    const body = { contents, generationConfig: { temperature, maxOutputTokens: maxTokens + 1500 } };   // +1500: düşünme belirteçleri yanıtı yutmasın
    if (sys && messages.some(m => m.role !== 'system')) body.systemInstruction = { parts: [{ text: sys }] };
    if (json) body.generationConfig.responseMimeType = 'application/json';
    return body;
}

async function geminiChat(messages, { temperature = 0.5, maxTokens = 2048, json = false } = {}) {
    const keys = getGeminiKeys();
    if (!keys.length) throw new Error('API anahtarı eksik. Ayarlardan Groq veya Gemini anahtarı ekleyin.');
    let lastReason = 'Bilinmeyen hata', badKeys = 0;
    for (const model of GEMINI_MODELS) {
        let modelGone = false;
        for (const key of keys) {
            try {
                const res = await fetchWithTimeout(`${GEMINI_BASE}${model}:generateContent`, 30000, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
                    body: JSON.stringify(toGeminiPayload(messages, { temperature, maxTokens, json }))
                });
                if (res.ok) {
                    const data = await res.json();
                    const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
                    const text = parts.filter(p => !p.thought).map(p => p.text || '').join('').trim();
                    if (text) return text;
                    lastReason = 'Gemini boş yanıt döndürdü'; continue;
                }
                let detail = ''; try { detail = ((await res.json()).error || {}).message || ''; } catch (e) {}
                console.warn('[Gemini]', model, res.status, detail);
                if (res.status === 429) lastReason = 'Gemini kotası doldu (429).';
                else if (res.status === 401 || res.status === 403 || (res.status === 400 && /API key|API_KEY/i.test(detail))) { lastReason = 'Gemini API anahtarı geçersiz.'; badKeys++; }
                else if (res.status === 404) { lastReason = `Model kullanılamıyor: ${model}`; modelGone = true; break; }
                else lastReason = `Gemini sunucu hatası (${res.status}) ${detail}`.trim();
            } catch (e) {
                lastReason = e.name === 'AbortError' ? 'Zaman aşımı, tekrar deneyin.' : 'Bağlantı hatası (internet/engelleyici?).';
            }
        }
        if (badKeys >= keys.length) break;
        if (modelGone) continue;
    }
    throw new Error(lastReason);
}

// Tüm yapay zeka istekleri buradan geçer (adı geriye uyum için groqChat kaldı)
async function groqChat(messages, opts = {}) {
    const hasGroq = getGroqKeys().length > 0, hasGem = getGeminiKeys().length > 0;
    if (!hasGroq && !hasGem) throw new Error('API anahtarı eksik. Ayarlardan Groq veya Gemini anahtarı ekleyin.');
    let groqErr = null;
    if (hasGroq) {
        try { return await groqOnly(messages, opts); }
        catch (e) { groqErr = e; if (!hasGem) throw e; console.warn('[AI] Groq başarısız, Gemini deneniyor:', e.message); }
    }
    try { return await geminiChat(messages, opts); }
    catch (e) { throw new Error(groqErr ? `${groqErr.message} | ${e.message}` : e.message); }
}

// Anahtar metin dosyasından içe aktarma: "gsk_..." ve "AIza..." satırlarını türüne göre ayırır (başlık satırları isteğe bağlı)
function parseKeysFromText(text) {
    const out = { groq: [], gemini: [] };
    const re = /(gsk_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_\-]{30,})/g;
    let m;
    while ((m = re.exec(String(text || '')))) { const k = m[1]; const list = k.startsWith('gsk_') ? out.groq : out.gemini; if (!list.includes(k)) list.push(k); }
    return out;
}
function importKeysFromText(text) {
    const found = parseKeysFromText(text);
    let addG = 0, addM = 0, dup = 0;
    const g = getGroqKeys(), m = getGeminiKeys();
    found.groq.forEach(k => { if (g.includes(k)) dup++; else { g.push(k); addG++; } });
    found.gemini.forEach(k => { if (m.includes(k)) dup++; else { m.push(k); addM++; } });
    localStorage.setItem('groqApiKeys', JSON.stringify(g));
    localStorage.setItem('geminiApiKeys', JSON.stringify(m));
    return { addG, addM, dup, total: found.groq.length + found.gemini.length };
}
function importKeysFile(input) {
    const f = input && input.files && input.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
        const r = importKeysFromText(rd.result);
        loadGroqKeys();
        if (!r.total) { alert('Dosyada geçerli anahtar bulunamadı. Groq anahtarları gsk_ ile, Gemini anahtarları AIza ile başlamalı.'); }
        else showToastGlobal(`✅ ${r.addG} Groq + ${r.addM} Gemini anahtarı eklendi` + (r.dup ? ` (${r.dup} zaten vardı)` : ''), 4000);
        input.value = '';
    };
    rd.readAsText(f);
}

// ==========================================
// 1. YAPAY ZEKA SOHBET & ÖZET (BİRLEŞTİRİLMİŞ)
// ==========================================

let currentArticleChatHistory = []; 
let currentArticleContext = "";   

function resetArticleChat(fullText, description) {
    currentArticleChatHistory = []; 
    if (fullText.length > 100) {
        currentArticleContext = fullText.substring(0, 7000); 
    } else {
        currentArticleContext = "TAM METİN ÇEKİLEMEDİ. HABER ÖZETİ: " + description;
    }
    
    const historyDiv = document.getElementById('aiChatHistory');
    if (historyDiv) {
        historyDiv.innerHTML = ''; 
    }
}

async function handleAIRequest() {
    const resultModal = document.getElementById('aiInlineResult');
    if (resultModal) resultModal.classList.add('show');
    
    if (currentArticleChatHistory.length > 0) return; 

    await getAIResponseWithHistory("Bu haberi benim için özetle ve en önemli detayları maddeler halinde listele.", true);
}

async function handleNewChatMessage(inputId = 'aiChatInput') {
    const inputEl = document.getElementById(inputId);
    const userInput = inputEl.value.trim();
    if (!userInput) return;

    const resultModal = document.getElementById('aiInlineResult');
    if (resultModal) {
        resultModal.classList.add('show');
        resultModal.style.display = 'flex';
    }

    const historyDiv = document.getElementById('aiChatHistory');
    historyDiv.insertAdjacentHTML('beforeend', `<div class="ai-msg user">${escapeHtml(userInput)}</div>`);
    
    if (inputId === 'aiChatInputInner') {
        inputEl.value = ''; 
    } else {
        const innerInput = document.getElementById('aiChatInputInner');
        if(innerInput) innerInput.value = ''; 
    }
    
    historyDiv.scrollTop = historyDiv.scrollHeight; 

    await getAIResponseWithHistory(userInput);
}

// Yapay zeka kullanılamıyorsa (anahtar yok / kota dolu / hata) yerel yedek: özet için en önemli cümleler, soru için haberdeki ilgili cümleler
function localFallbackHtml(query, isSummary, reason) {
    const ctx = String(currentArticleContext || '').replace(/^TAM METİN ÇEKİLEMEDİ\. HABER ÖZETİ: /, '');
    const hint = { title: (document.getElementById('modalTitle') || {}).textContent || '', description: '' };
    if (isSummary && window.localSummaryHtml) {
        return window.localSummaryHtml(ctx, hint, reason ? 'Yapay zeka şu an kullanılamadı (' + reason + '); haberdeki en önemli cümleler seçildi.' : 'Yapay zeka anahtarı tanımlı değil; haberdeki en önemli cümleler seçildi.');
    }
    const ans = window.localAnswer ? window.localAnswer(query, ctx) : '';
    const note = reason ? 'Yapay zeka şu an kullanılamadı (' + reason + ').' : 'Yapay zeka anahtarı tanımlı değil.';
    return ans ? '<p>' + escapeHtml(ans) + '</p><p style="opacity:.65;font-size:.8rem;">' + escapeHtml(note) + ' Haberdeki en ilgili cümleler gösterildi.</p>'
               : '<p>Haberde bu soruyla eşleşen bir cümle bulamadım.</p><p style="opacity:.65;font-size:.8rem;">' + escapeHtml(note) + '</p>';
}

async function getAIResponseWithHistory(query, isSummary = false) {
    const historyDiv = document.getElementById('aiChatHistory');
    const sendBtn = document.getElementById('aiChatSendBtn');
    
    const apiKeys = allAIKeys();
    if (apiKeys.length === 0) {
        historyDiv.insertAdjacentHTML('beforeend', `<div class="ai-msg assistant">${localFallbackHtml(query, isSummary, '')}</div>`);
        currentArticleChatHistory.push({ role: "user", content: query });
        currentArticleChatHistory.push({ role: "assistant", content: "(yerel yanıt)" });
        historyDiv.scrollTop = historyDiv.scrollHeight;
        return;
    }

    if(sendBtn) {
        sendBtn.disabled = true;
        sendBtn.innerText = "⏳";
    }

    const loadingDiv = document.createElement('div');
    loadingDiv.className = "ai-msg assistant loading";
    loadingDiv.innerText = "🤖 Düşünüyor...";
    historyDiv.appendChild(loadingDiv);
    historyDiv.scrollTop = historyDiv.scrollHeight;

    const systemPrompt = getAIPrompt('chatAssistant');

    let messagesPayload = [
        { role: "system", content: systemPrompt },
        { role: "user", content: `[HABER METNİ/ÖZETİ]:\n${currentArticleContext}` }
    ];

    messagesPayload.push(...currentArticleChatHistory);
    messagesPayload.push({ role: "user", content: query });

    try {
        const text = await groqChat(messagesPayload, { temperature: 0.5, maxTokens: 2048 });
        const cleanHtml = text.replace(/```html/g, '').replace(/```/g, '').trim();
        loadingDiv.remove();
        historyDiv.insertAdjacentHTML('beforeend', `<div class="ai-msg assistant">${cleanHtml}</div>`);
        currentArticleChatHistory.push({ role: "user", content: query });
        currentArticleChatHistory.push({ role: "assistant", content: cleanHtml });
    } catch (err) {
        loadingDiv.remove();
        historyDiv.insertAdjacentHTML('beforeend', `<div class="ai-msg assistant">${localFallbackHtml(query, isSummary, String(err.message || err).slice(0, 70))}</div>`);
    }
    if(sendBtn) { sendBtn.disabled = false; sendBtn.innerText = "Gönder"; }
    historyDiv.scrollTop = historyDiv.scrollHeight;
}

function closeAIResult() {
    const modal = document.getElementById('aiInlineResult');
    if(modal) {
        modal.classList.remove('show');
        modal.style.display = 'none';
    }
}

// ==========================================
// 2. AKILLI METİN BULUCU (FALLBACK)
// ==========================================

async function attemptToFindMissingTextWithAI(art, textContainer) {
    textContainer.innerHTML = `<div class="loading-pulse" style="padding: 20px; text-align: center; color: var(--accent);">⚠️ Sitenin güvenlik duvarı aşılamadı.<br><br>🤖 Yapay zeka bu haberin tam metnini internet hafızasından bulmaya çalışıyor...</div>`;
    
    const apiKeys = allAIKeys();
    if (apiKeys.length === 0) {
        textContainer.innerHTML = `<div class="status-msg">⚠️ Metni AI ile tamamlamak için Ayarlar'dan API anahtarı eklemelisiniz.</div>`;
        return;
    }

    const prompt = getAIPrompt('textFinder') + `\n\nHaber Başlığı: ${art.title}\nHaber Özeti: ${art.description}`;

    const showSummaryOnly = (msg) => {
        textContainer.innerHTML = `<div class="status-msg" style="padding:15px; border-radius:8px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3);">${escapeHtml(msg)}</div><p style="padding:15px; font-size:1.1rem; line-height:1.6;">${escapeHtml(art.description)}</p>`;
        resetArticleChat(art.description, art.description);
    };
    try {
        const aiFoundText = (await groqChat([{ role: "user", content: prompt }], { temperature: 0.1, maxTokens: 2500 })).trim();
        if (aiFoundText.includes("internet hafızamdan erişemedim") || aiFoundText.length <= art.description.length + 50) {
            showSummaryOnly("🤖 Yapay zeka bu haberin tam metnini bulamadı. Özet aşağıdadır:");
        } else {
            const paragraphs = aiFoundText.split('\n').filter(p => p.trim().length > 30);
            textContainer.innerHTML = `<div style="padding:10px; text-align:center; color:#10b981; font-weight:bold; font-size:0.9rem; border-bottom:1px solid #10b981; margin-bottom:15px;">✨ Bu metin yapay zeka hafızasından üretildi, doğruluğunu kontrol edin.</div>`;
            const tempDiv = document.createElement('div');
            window.formatTextWithControls(paragraphs, tempDiv);
            textContainer.appendChild(tempDiv);
            resetArticleChat(aiFoundText, art.description);
        }
    } catch (err) {
        showSummaryOnly("❌ " + err.message);
    }
}


// ==========================================
// 3. API ANAHTARI VE RSS AI YÖNETİMİ
// ==========================================

function loadGroqKeys() {
    const groq = getGroqKeys(), gem = getGeminiKeys();
    const listDiv = document.getElementById('groqKeysList');
    if (!listDiv) return;

    listDiv.innerHTML = '';
    if (!groq.length && !gem.length) {
        listDiv.innerHTML = '<div style="font-size: 0.85rem; color: #ef4444; padding: 10px; background: rgba(239, 68, 68, 0.1); border-radius: 8px; border: 1px dashed #ef4444;">⚠️ Henüz bir API anahtarı eklenmedi. Yapay zeka özellikleri çalışmayacaktır.</div>';
        return;
    }
    const row = (label, key, prov, index) => {
        const masked = key.substring(0, 6) + '••••••••••••••••' + key.substring(key.length - 4);
        return `
            <div style="display: flex; justify-content: space-between; align-items: center; gap:8px; background: rgba(255,255,255,0.05); padding: 10px 15px; border-radius: 8px; border: 1px solid var(--surface-light);">
                <span style="font-size:0.75rem; font-weight:bold; color:#fff; background:${prov === 'groq' ? '#f97316' : '#3b82f6'}; padding:2px 8px; border-radius:10px;">${label}</span>
                <span style="flex:1; font-family: monospace; color: #a7f3d0; font-size: 0.9rem;">${masked}</span>
                <button onclick="removeAIKey('${prov}', ${index})" style="background: rgba(239, 68, 68, 0.2); color: var(--danger); border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: bold; pointer-events: auto;">Sil</button>
            </div>`;
    };
    groq.forEach((k, i) => { listDiv.innerHTML += row('Groq', k, 'groq', i); });
    gem.forEach((k, i) => { listDiv.innerHTML += row('Gemini', k, 'gemini', i); });
}

// Tek anahtar ekleme: türü ön ekinden anlaşılır (gsk_ = Groq, AIza = Gemini)
function addGroqKey() {
    const input = document.getElementById('newGroqKeyInput');
    const newKey = input.value.trim();
    if (!newKey) return;

    const isGroq = newKey.startsWith('gsk_'), isGem = /^AIza/.test(newKey);
    if (!isGroq && !isGem) {
        alert("Anahtar tanınmadı. Groq anahtarı gsk_ ile, Gemini anahtarı AIza ile başlamalıdır.");
        return;
    }
    const store = isGroq ? 'groqApiKeys' : 'geminiApiKeys';
    const keys = JSON.parse(localStorage.getItem(store)) || [];
    if (!keys.includes(newKey)) {
        keys.push(newKey);
        localStorage.setItem(store, JSON.stringify(keys));
        input.value = '';
        loadGroqKeys();
        showToastGlobal(isGroq ? "✅ Groq API anahtarı eklendi!" : "✅ Gemini API anahtarı eklendi!", 3000);
    } else {
        alert("Bu anahtar zaten ekli!");
    }
}

function removeAIKey(provider, index) {
    const store = provider === 'gemini' ? 'geminiApiKeys' : 'groqApiKeys';
    let keys = JSON.parse(localStorage.getItem(store)) || [];
    keys.splice(index, 1);
    localStorage.setItem(store, JSON.stringify(keys));
    loadGroqKeys();
}
function removeGroqKey(index) { removeAIKey('groq', index); }

async function findRssWithAI() {
    const topicInput = document.getElementById('aiRssTopic');
    const topic = topicInput.value.trim();
    const resultsDiv = document.getElementById('aiRssResults');

    if (!topic) {
        alert("Lütfen bir konu veya alan adı girin (Örn: Teknoloji, Kripto, Spor)");
        return;
    }

    const apiKeys = allAIKeys();
    if (apiKeys.length === 0) {
        alert("Lütfen Ayarlar menüsünden geçerli bir Groq API anahtarı ekleyin.");
        return;
    }

    resultsDiv.innerHTML = '<div style="text-align:center; padding: 10px; color: var(--accent); animation: pulse 1s infinite;">⏳ Yapay zeka interneti tarıyor...</div>';
    
    const prompt = getAIPrompt('rssFinder').replace(/{topic}/g, topic);
    
    try {
        let content = (await groqChat([{ role: "user", content: prompt }], { temperature: 0.3, maxTokens: 1200 })).trim();
        content = content.replace(/```json/g, '').replace(/```/g, '').trim();
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        const rssList = JSON.parse(jsonMatch ? jsonMatch[0] : content);
        resultsDiv.innerHTML = '';

        if(rssList.length === 0) {
            resultsDiv.innerHTML = '<div style="color:#fca5a5; font-size:0.85rem;">Sonuç bulunamadı.</div>';
            return;
        }

        rssList.forEach(rss => {
            const btn = document.createElement('div');
            btn.style.cssText = "text-align: left; padding: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; cursor: pointer; display: flex; flex-direction: column; transition: 0.3s;";
            btn.onmouseover = () => { if(btn.style.pointerEvents !== "none") btn.style.borderColor = "var(--primary)"; };
            btn.onmouseout = () => { if(btn.style.pointerEvents !== "none") btn.style.borderColor = "rgba(255,255,255,0.1)"; };
            
            btn.innerHTML = `
                <div style="font-weight: bold; color: white; display:flex; justify-content:space-between; align-items:center;">
                    <span>${rss.name}</span>
                    <span class="ai-add-badge" style="font-size:0.75rem; background:var(--primary); padding:4px 10px; border-radius:6px; transition:0.3s; font-weight:bold;">Ekle</span>
                </div>
                <span style="font-size:0.75rem; color:var(--text-muted); margin-top:5px; word-break:break-all;">${rss.url}</span>
            `;
            
            btn.onclick = function() {
                autoFillAndAddRss(rss.name, rss.url);
                const badge = this.querySelector('.ai-add-badge');
                if(badge) {
                    badge.innerText = "Eklendi ✅";
                    badge.style.background = "var(--success)"; 
                }
                this.style.borderColor = "var(--success)";
                this.style.background = "rgba(16, 185, 129, 0.1)";
                this.style.pointerEvents = "none"; 
            };
            resultsDiv.appendChild(btn);
        });

    } catch (err) {
        console.error("RSS getirme hatası:", err);
        resultsDiv.innerHTML = `<div style="color:var(--danger); font-size:0.85rem;">⚠️ ${escapeHtml(err.message)}</div>`;
    }
}

function autoFillAndAddRss(name, url) {
    const manualSection = document.getElementById('manualAddSection');
    const nameInput = document.getElementById('newRssName');
    const urlInput = document.getElementById('newRssUrl');
    
    if (manualSection && nameInput && urlInput) {
        manualSection.classList.add('show');
        nameInput.value = name;
        urlInput.value = url;
        
        const saveBtn = manualSection.querySelector('button');
        if (saveBtn) {
            setTimeout(() => {
                saveBtn.click(); 
                setTimeout(() => {
                    nameInput.value = '';
                    urlInput.value = '';
                }, 400); 
            }, 100);
        } else {
            if (typeof addCustomRSSManual === "function") addCustomRSSManual();
        }
    } else {
        alert(`Kutucuklar bulunamadı. Lütfen URL'yi kendiniz kopyalayın: ${url}`);
    }
}

// ==========================================
// 4. ÇEVİRİ VE SES İŞLEMLERİ (METİN ETKİLEŞİMLERİ)
// ==========================================

// Çeviri: tek bir adrese bağlı kalmaz. Sağlayıcılar sırayla denenir, çalışan hatırlanır, hata nedeni mesajda görünür.
const GT_CACHE = new Map();
let gtPref = 0;   // en son çalışan sağlayıcı önce denenir

function gtFlatten(d) {   // gtx / dict-chrome-ex yanıt biçimlerini düz metne çevirir
    if (d && Array.isArray(d.sentences)) return d.sentences.map(x => x.trans || '').join('');
    if (Array.isArray(d)) {
        if (Array.isArray(d[0])) return d[0].map(x => (Array.isArray(x) ? x[0] : x) || '').join('');
        if (typeof d[0] === 'string') return d[0];
    }
    return '';
}
function gtSplit(c, max) {   // cümle sınırından max karakterlik parçalara böler
    const out = [];
    (c.match(/[^.!?…]+[.!?…]+["”')]*\s*|[^.!?…]+$/g) || [c]).forEach(s => {
        while (s.length > max) { out.push(s.slice(0, max)); s = s.slice(max); }
        if (out.length && (out[out.length - 1] + s).length < max) out[out.length - 1] += s; else out.push(s);
    });
    return out;
}
const GT_PROVIDERS = [
    { name: 'Google', run: async (c, tl, sl) => {
        const r = await fetchWithTimeout(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(c)}`, 7000);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return gtFlatten(await r.json());
    } },
    { name: 'Google2', run: async (c, tl, sl) => {
        const r = await fetchWithTimeout(`https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${sl}&tl=${tl}&q=${encodeURIComponent(c)}`, 7000);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return gtFlatten(await r.json());
    } },
    { name: 'MyMemory', run: async (c, tl, sl) => {
        const parts = await Promise.all(gtSplit(c, 450).map(async q => {
            const r = await fetchWithTimeout(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${sl === 'auto' ? 'Autodetect' : sl}|${tl}`, 8000);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const d = await r.json();
            const t = d && d.responseData && d.responseData.translatedText;
            if (!t || (d.responseStatus && Number(d.responseStatus) !== 200) || /MYMEMORY WARNING|INVALID/i.test(t)) throw new Error('kota/geçersiz');
            return t;
        }));
        return parts.join(' ');
    } },
    { name: 'Vekil', run: async (c, tl, sl) => {   // doğrudan erişim engelliyse mevcut CORS vekilleri üzerinden
        if (typeof fetchHtmlRace !== 'function') throw new Error('vekil yok');
        const raw = await fetchHtmlRace(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(c)}`);
        return gtFlatten(JSON.parse(raw));
    } }
];

// Kaynak dil: seçili haber dili çeviriciye açıkça bildirilir, tahmine bırakılmaz.
// Metin açıkça başka bir dildeyse (ör. bağlantıyla açılan haber) o dil verilir; kaynak = hedef çıkarsa ancak o zaman 'auto'.
function transSrc(text, tl) {
    const reg = String(typeof currentRegion === 'string' ? currentRegion : '').toLowerCase();
    let d = ''; try { d = (window.detectLang && window.detectLang(text)) || ''; } catch (e) {}
    const sl = d || (ttsLangMap[reg.toUpperCase()] ? reg : '');
    return sl && sl !== String(tl).split('-')[0] ? sl : 'auto';
}
async function gtChunk(c, tl, errs, sl) {
    for (let k = 0; k < GT_PROVIDERS.length; k++) {
        const idx = (gtPref + k) % GT_PROVIDERS.length, p = GT_PROVIDERS[idx];
        try {
            const t = (await p.run(c, tl, sl || 'auto') || '').trim();
            if (t) { gtPref = idx; return t; }
            errs.push(p.name + ': boş yanıt');
        } catch (e) {
            errs.push(p.name + ': ' + (e && e.name === 'AbortError' ? 'zaman aşımı' : (e && e.message) || 'hata'));
        }
    }
    return '';
}

const AI_LANG_NAMES = { hi:'Hintçe', tr:'Türkçe', en:'İngilizce', de:'Almanca', fr:'Fransızca', es:'İspanyolca', it:'İtalyanca', ru:'Rusça', ar:'Arapça', pt:'Portekizce', nl:'Felemenkçe', ja:'Japonca', ko:'Korece', 'zh-CN':'Çince', zh:'Çince', pl:'Lehçe', uk:'Ukraynaca', fa:'Farsça', az:'Azerbaycanca' };
const AI_TR_CACHE = new Map();
// Kullanıcı isteyince: kendi Groq/Gemini anahtarlarıyla yapay zeka çevirisi. Başarısızsa hata fırlatır.
async function getAITranslation(text, tl) {
    text = String(text || '').trim();
    if (!text) return '';
    if (!allAIKeys().length) throw new Error('Ayarlardan Groq veya Gemini anahtarı ekleyin');
    const key = tl + '|' + text;
    if (AI_TR_CACHE.has(key)) return AI_TR_CACHE.get(key);
    const lang = AI_LANG_NAMES[tl] || tl;
    const out = (await groqChat([
        { role: 'system', content: 'Sen profesyonel bir haber çevirmenisin. Verilen metni doğal, akıcı ve doğru biçimde ' + lang + ' diline çevir.' + (AI_LANG_NAMES[transSrc(text, tl)] ? ' Kaynak dil: ' + AI_LANG_NAMES[transSrc(text, tl)] + '.' : '') + ' Anlamı değiştirme, ekleme yapma, yorum ya da açıklama yazma, özel isimleri koru. Metin zaten ' + lang + ' ise olduğu gibi döndür. SADECE çeviriyi yaz.' },
        { role: 'user', content: text }
    ], { temperature: 0.2, maxTokens: 2048 })).trim();
    if (!out) throw new Error('boş yanıt');
    if (AI_TR_CACHE.size > 200) AI_TR_CACHE.clear();
    AI_TR_CACHE.set(key, out);
    return out;
}

async function getTranslation(text, targetLang, srcLang) {
    text = String(text || '').trim();
    if (!text) return '';
    const sl = srcLang && srcLang !== targetLang ? srcLang : transSrc(text, targetLang);
    const key = sl + '>' + targetLang + '|' + text;
    if (GT_CACHE.has(key)) return GT_CACHE.get(key);
    const chunks = gtSplit(text, 1200);   // uzun paragraflar GET isteğine sığmaz
    const errs = [];
    const parts = await Promise.all(chunks.map(c => gtChunk(c, targetLang, errs, sl)));
    if (parts.some(p => !p)) {
        try { console.warn('Çeviri hatası:', errs.join(' | ')); } catch (e) {}
        return '⚠️ Çeviri bağlantı hatası (' + errs.slice(0, 3).join('; ').slice(0, 110) + ')';
    }
    const out = parts.join(' ').trim();
    if (GT_CACHE.size > 300) GT_CACHE.clear();
    GT_CACHE.set(key, out);
    return out;
}

// Tek kelime: cümlesiz ve dili tahmin ettirilerek çevrilince "Rusyano", "tetiklendide" gibi bozuk ekler çıkıyordu.
// Önce kaynak dil açıkça verilip sözlük karşılıkları istenir; olmazsa genel çeviriye düşülür.
function wordSrcLang(text, near) {
    try {
        const find = t => (window.detectLang && t ? window.detectLang(String(t).slice(0, 900)) : '') || '';
        const all = () => [...document.querySelectorAll('#fullTextContainer .p-text')].slice(0, 6).map(e => e.innerText).join(' ');
        const reg = String(typeof currentRegion === 'string' ? currentRegion : '').toLowerCase();      // paragraf kısaysa haberin tamamı, o da olmazsa seçili haber dili
        return find(near) || find(all()) || (ttsLangMap[reg.toUpperCase()] ? reg : '');
    } catch (e) { return ''; }
}
function pickDictTerms(d) {      // [çeviri, sözlük] yanıtından en çok 3 karşılık
    const out = [], add = t => { t = String(t || '').trim(); if (t && !out.some(x => x.toLocaleLowerCase('tr') === t.toLocaleLowerCase('tr'))) out.push(t); };
    if (d && Array.isArray(d[1])) d[1].slice(0, 2).forEach(g => { if (g && Array.isArray(g[1])) g[1].slice(0, 3).forEach(add); });
    return out.slice(0, 3);
}
async function getWordTranslation(text, tl, near, onBetter) {
    text = String(text || '').trim();
    const sl = wordSrcLang(text, near);
    if (/^(fr|it)$/.test(sl)) text = text.replace(/^(l|d|j|m|t|s|c|n|qu|jusqu|lorsqu|puisqu|un|dell|all|dall|nell|sull|quest)['’](?=\p{L}{2})/iu, '');      // l'accord → accord
    if (!text || !sl || sl === tl || text.split(/\s+/).length > 3) {
        try { return text.length < 400 ? await limitMs(gtQuick(text, tl, sl && sl !== tl ? sl : 'auto'), 14000) : await getTranslation(text, tl, sl); }
        catch (e) { return '⚠️ Çeviri alınamadı, tekrar dokun'; }
    }
    const key = 'w|' + sl + '|' + tl + '|' + text;
    if (GT_CACHE.has(key)) return GT_CACHE.get(key);
    // Sözlük ve genel çeviri aynı anda başlar: ilk gelen hemen gösterilir, sözlük sonradan gelirse yerine geçer
    const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&dt=bd&q=${encodeURIComponent(text)}`;
    const dict = Date.now() < wordDictOff ? Promise.reject(new Error('sözlük kapalı')) : limitMs((async () => {
        const r = await fetchWithTimeout(u, 5000); if (!r.ok) throw new Error('HTTP ' + r.status);
        const d = await r.json(), terms = pickDictTerms(d), out = terms.length ? terms.join(', ') : gtFlatten(d).trim();
        if (!out) throw new Error('boş');
        GT_CACHE.set(key, out); return out;
    })(), 5500).catch(e => { wordDictOff = Date.now() + 300000; throw e; });      // ulaşılamıyorsa 5 dk boyunca hiç bekletme
    const quick = new Promise(r => setTimeout(r, Date.now() < wordDictOff ? 0 : 500)).then(() => GT_CACHE.has(key) ? GT_CACHE.get(key) : gtQuick(text, tl, sl));
    let shown = '';
    dict.then(t => { if (shown && shown !== t && onBetter) onBetter(t); }, () => {});
    try { shown = await limitMs(Promise.any([dict, quick]), 12000); } catch (e) { shown = '⚠️ Çeviri alınamadı, kelimeye tekrar dokun'; }
    return shown;
}
let wordDictOff = 0;
function limitMs(p, ms) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('zaman aşımı')), ms))]); }
// Kısa metin: servisler sırayla beklenmez, kısa aralıklarla başlatılıp ilk yanıt alınır
async function gtQuick(text, tl, sl) {
    const key = 'q|' + sl + '>' + tl + '|' + text;
    if (GT_CACHE.has(key)) return GT_CACHE.get(key);
    const n = GT_PROVIDERS.length, out = await Promise.any(GT_PROVIDERS.map((_, i) => (gtPref + i) % n).map(async (idx, i) => {
        await new Promise(r => setTimeout(r, i * 900));
        const t = (await limitMs(GT_PROVIDERS[idx].run(text, tl, sl || 'auto'), 9000) || '').trim();
        if (!t) throw new Error('boş');
        return { t, idx };
    }));
    gtPref = out.idx; GT_CACHE.set(key, out.t); return out.t;
}
// ✨ kelime çevirisi: yapay zeka kelimeyi geçtiği cümleyle birlikte görür
async function getAIWord(text, tl, near) {
    near = String(near || '').replace(/\s+/g, ' ').trim();
    if (!near || text.split(/\s+/).length > 6) return getAITranslation(text, tl);
    if (!allAIKeys().length) throw new Error('Ayarlardan Groq veya Gemini anahtarı ekleyin');
    const at = Math.max(0, near.indexOf(text) - 200), ctx = near.slice(at, at + 420), key = tl + '|w|' + text + '|' + ctx;
    if (AI_TR_CACHE.has(key)) return AI_TR_CACHE.get(key);
    const lang = AI_LANG_NAMES[tl] || tl;
    const out = (await groqChat([
        { role: 'system', content: 'Verilen kelimenin, geçtiği cümledeki anlamının ' + lang + ' karşılığını yaz. En fazla 3 karşılık, virgülle ayır. Fiilse mastar, isimse yalın hâlini kullan. Açıklama yazma.' },
        { role: 'user', content: (AI_LANG_NAMES[wordSrcLang(text, near)] ? 'Kaynak dil: ' + AI_LANG_NAMES[wordSrcLang(text, near)] + '\n' : '') + 'Kelime: ' + text + '\nCümle: ' + ctx }
    ], { temperature: 0.1, maxTokens: 300 })).trim();
    if (!out) throw new Error('boş yanıt');
    if (AI_TR_CACHE.size > 200) AI_TR_CACHE.clear();
    AI_TR_CACHE.set(key, out); return out;
}

async function translateParagraph(idx, btnEl) {
    const pEl = document.getElementById('p_' + idx);
    const transDiv = document.getElementById('trans_' + idx);
    if (!pEl || !transDiv) return;
    const targetLang = document.getElementById('targetLangSelect').value;

    if (btnEl.classList.contains('on')) {          // ikinci dokunuş: kapat
        transDiv.style.display = 'none';
        btnEl.classList.remove('on');
        return;
    }
    btnEl.classList.add('on');
    transDiv.style.display = 'block';
    if (transDiv.dataset.lang === targetLang && transDiv.dataset.done) { renderTrans(transDiv, idx, transDiv.dataset.done, transDiv.dataset.ai === '1'); return; }
    transDiv.textContent = '⏳ …';
    const translated = await getTranslation(pEl.innerText, targetLang, wordSrcLang('', pEl.innerText));
    if (translated.startsWith('⚠️')) { transDiv.textContent = translated; return; }
    transDiv.dataset.lang = targetLang; transDiv.dataset.done = translated; transDiv.dataset.ai = '0';
    renderTrans(transDiv, idx, translated, false);
}

// Çeviri balonu: metin + küçük ✨ düğmesi (kendi yapay zeka anahtarınla daha iyi çeviri)
function renderTrans(transDiv, idx, text, isAI) {
    transDiv.textContent = '';
    transDiv.appendChild(document.createTextNode(text));
    if (isAI) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ai-tr-btn'; b.textContent = '✨';
    b.title = 'Yapay zeka ile çevir (kendi API anahtarınla)'; b.setAttribute('aria-label', 'Yapay zeka ile çevir');
    b.onclick = (e) => { e.stopPropagation(); aiRetranslateParagraph(idx, b); };
    transDiv.appendChild(b);
}

async function aiRetranslateParagraph(idx, btn) {
    const pEl = document.getElementById('p_' + idx), transDiv = document.getElementById('trans_' + idx);
    if (!pEl || !transDiv) return;
    const lang = document.getElementById('targetLangSelect').value;
    btn.disabled = true; btn.textContent = '⏳';
    try {
        const t = await getAITranslation(pEl.innerText, lang);
        transDiv.dataset.lang = lang; transDiv.dataset.done = t; transDiv.dataset.ai = '1';
        renderTrans(transDiv, idx, t, true);
    } catch (e) {
        btn.disabled = false; btn.textContent = '✨';
        if (typeof showToastGlobal === 'function') showToastGlobal('⚠️ AI çeviri yapılamadı: ' + String(e.message || e).slice(0, 80), 3500);
    }
}

function translateSingleWord(spanEl, event) {
    document.querySelectorAll('.t-word').forEach(el => el.classList.remove('highlighted'));
    spanEl.classList.add('highlighted');
    const cleanText = spanEl.innerText.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\p{M}]+$/gu, '');      // \p{M}: Hintçe/Arapça ünlü işaretleri kelimenin parçası
    const rect = spanEl.getBoundingClientRect(), p = spanEl.closest('.p-text');
    showTooltip(cleanText, rect, p ? p.innerText : '');
}

let tooltipTimeout;
document.addEventListener('selectionchange', () => {
    clearTimeout(tooltipTimeout);
    tooltipTimeout = setTimeout(() => {
        const selection = window.getSelection();
        const text = selection.toString().trim();
        
        if(text.length > 0) {
            document.querySelectorAll('.t-word').forEach(el => el.classList.remove('highlighted'));
        }

        if (text.length > 0 && selection.anchorNode) {
            let parent = selection.anchorNode.nodeType === 3 ? selection.anchorNode.parentNode : selection.anchorNode;
            if (parent && parent.closest && (parent.closest('#readerView') || (window.gramOn && window.gramOn() && parent.closest('.cb-sum')))) {
                const range = selection.getRangeAt(0);
                const rect = range.getBoundingClientRect();
                const pt = parent.closest('.p-text, .cb-p, li'); showTooltip(text, rect, pt ? (pt.dataset.grText || pt.innerText) : '');
            }
        }
    }, 400); 
});

let tipSeq = 0, tipNear = '';
// Seslendirme: seçili haber dili değil, metnin kendi dili (bağlantıyla açılan haberlerde farklı olabilir)
function speechLang(near) {
    const l = wordSrcLang('', near), more = { IT: 'it-IT', PT: 'pt-PT', NL: 'nl-NL', JA: 'ja-JP', KO: 'ko-KR' }, k = l.toUpperCase();
    return ttsLangMap[k] || more[k] || ttsLangMap[currentRegion] || 'en-US';
}
async function showTooltip(text, rect, near) {
    if(!text) return;
    const tooltip = document.getElementById('wordTooltip');
    const targetLang = document.getElementById('targetLangSelect').value;
    const gramCtx = (window.gramCtx && window.gramOn && window.gramOn()) ? window.gramCtx() : '';   // seçimin geçtiği paragraf (AI'a sor için)
    
    tooltip.innerText = '⏳...';
    tooltip.style.display = 'block';
    
    tooltip.style.position = 'fixed';
    tooltip.style.top = (rect.bottom + 10) + 'px'; 
    tooltip.style.left = (rect.left + (rect.width/2)) + 'px';

    const seq = ++tipSeq; tipNear = near || ''; delete tooltip.dataset.ai;
    let translated;
    try { translated = await getWordTranslation(text, targetLang, near, t => { const sp = seq === tipSeq && tooltip.querySelector('span'); if (sp && !tooltip.dataset.ai) sp.textContent = t; }); }
    catch (e) { translated = '⚠️ Çeviri alınamadı, kelimeye tekrar dokun'; }
    if (seq !== tipSeq) return;      // bu arada başka kelimeye dokunuldu
    const safeText = encodeURIComponent(text);

    tooltip.innerHTML = `
        <div onmousedown="listenSingleWord('${safeText}', event)" 
             ontouchstart="listenSingleWord('${safeText}', event)" 
             style="display: flex; align-items: center; justify-content: center; gap: 10px; cursor: pointer; width: 100%; height: 100%;">
            <span style="font-size: 1.05rem; pointer-events: none;">${escapeHtml(translated)}</span>
            <span style="background: rgba(255,255,255,0.2); border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; pointer-events: none;">🔊</span>
        </div>
    `;
    if (!translated.startsWith('⚠️')) {
        const ab = document.createElement('button');
        ab.type = 'button'; ab.className = 'ai-tr-btn'; ab.textContent = '✨'; ab.title = 'Yapay zeka ile çevir';
        const stop = (e) => e.stopPropagation();
        ab.onmousedown = stop; ab.ontouchstart = stop;
        ab.onclick = async (e) => {
            e.stopPropagation(); ab.disabled = true; ab.textContent = '⏳';
            try {
                const t = await getAIWord(text, targetLang, near);
                const sp = tooltip.querySelector('span'); if (sp) sp.textContent = t; tooltip.dataset.ai = '1';
                ab.remove();
            } catch (er) { ab.disabled = false; ab.textContent = '✨'; if (typeof showToastGlobal === 'function') showToastGlobal('⚠️ AI çeviri yapılamadı: ' + String(er.message || er).slice(0, 80), 3500); }
        };
        tooltip.appendChild(ab);
    }
    if (!translated.startsWith('⚠️') && window.gramTooltipBtn) window.gramTooltipBtn(tooltip, text, gramCtx);
    setTimeout(() => {
        const tRect = tooltip.getBoundingClientRect();
        if (tRect.right > window.innerWidth) {
            tooltip.style.left = (window.innerWidth - (tRect.width / 2) - 15) + 'px';
        } else if (tRect.left < 0) {
            tooltip.style.left = ((tRect.width / 2) + 15) + 'px';
        }
    }, 50);
}

function listenSingleWord(encodedText, event) {
    if(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    window.speechSynthesis.cancel(); 
    const text = decodeURIComponent(encodedText);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLang(tipNear);
    window.speechSynthesis.speak(utterance);
}

function hideTooltip() {
    document.getElementById('wordTooltip').style.display = 'none';
}

function listenParagraph(idx, btn) {
    window.speechSynthesis.cancel(); 
    
    if(btn.classList.contains('playing')) {
        btn.classList.remove('playing');
        btn.innerText = '🔊';
        return;
    }
    
    document.querySelectorAll('.btn-action-p').forEach(b => {
        if(b.innerText === '⏹️' || b.classList.contains('playing')) {
            b.classList.remove('playing');
            b.innerText = '🔊';
        }
    });
    const text = document.getElementById('p_' + idx).innerText;
    if(!text) return;
    
    btn.classList.add('playing');
    btn.innerText = '⏹️';
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLang(text);
    utterance.onend = () => {
        btn.classList.remove('playing');
        btn.innerText = '🔊';
    };
    utterance.onerror = () => {
        btn.classList.remove('playing');
        btn.innerText = '🔊';
    };
    window.speechSynthesis.speak(utterance);
}

document.addEventListener('click', (e) => {
    if (e.target.closest('input, textarea, select')) return;

    const selection = window.getSelection();
    const selectedText = selection.toString().trim();
    
    if (selectedText.length > 0 && !e.target.closest('#wordTooltip')) return;

    if(!e.target.classList.contains('t-word') && !e.target.closest('#wordTooltip')) {
        hideTooltip();
        document.querySelectorAll('.t-word').forEach(el => el.classList.remove('highlighted'));
    }
});

const modalBodyArea = document.getElementById('modalBodyArea');
if(modalBodyArea) {
    modalBodyArea.addEventListener('scroll', () => { hideTooltip(); }, {passive: true});
}
