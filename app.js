 const SUPABASE_URL = "https://snkrqbodhiqihbxpsrpv.supabase.co";
  const SUPABASE_KEY = "sb_publishable_qrjJsccxuth0YXI-xbd1nQ_CK5Q1ZrB";
  const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = id => document.getElementById(id);

  let usuario = null, unidade = null, editandoId = null, minhasLots = [];
  let colegas = [];   // profissionais da unidade [{id, nome, funcao}]

  // ================= UTILITÁRIOS =================
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const soDigitos = s => (s || "").replace(/\D/g, "");
  const dataBR = d => d ? d.split("-").reverse().join("/") : "";
  const fmtCPF = c => { c = soDigitos(c); return c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : c; };
  const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
  const horaHM = t => t ? t.slice(0,5) : "";
  const horaDe = ts => ts ? new Date(ts).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}) : "";
  const classeStatus = s => "s-" + String(s || "Agendado").replace(/\s+/g, "-");

  const MARCA_SVG = `<svg viewBox="0 0 24 24" fill="#fff" stroke="none"><path d="M12 5.2c-1.3-1-2.6-1.5-4-1.3C5.3 4.2 4 6.5 4.2 9.3c.2 2.4 1 4.2 1.5 6.3.4 1.9.7 4.3 2.1 4.3 1.6 0 1.7-3.4 2.4-5 .4-.9 1-1.2 1.8-1.2s1.4.3 1.8 1.2c.7 1.6.8 5 2.4 5 1.4 0 1.7-2.4 2.1-4.3.5-2.1 1.3-3.9 1.5-6.3.2-2.8-1.1-5.1-3.8-5.4-1.4-.2-2.7.3-4 1.3z"/></svg>`;
  // ================= APARÊNCIA (da pessoa e do consultório) =================
  const FONTES = ["Manrope","Poppins","Montserrat","Inter","DM Sans","Plus Jakarta Sans","Nunito","Outfit"];
  const PALETAS = [
    { nome:"Clássico", cor:"#4D6080", destaque:"#F4721E" },  { nome:"Petróleo", cor:"#2E5E66", destaque:"#E8743B" },
    { nome:"Oceano", cor:"#2F5D9A", destaque:"#F08A4B" },    { nome:"Esmeralda", cor:"#3F7D6A", destaque:"#E39B2D" },
    { nome:"Lavanda", cor:"#6B5BA8", destaque:"#E2689C" },   { nome:"Grafite", cor:"#4B5563", destaque:"#F2A23B" },
    { nome:"Vinho", cor:"#8E4A63", destaque:"#E58B5A" }];
  // mistura duas cores em hexadecimal (t = quanto da segunda)
  const rgbDe = h => { h = String(h || "").replace("#", ""); if (!/^[0-9a-f]{6}$/i.test(h)) return null; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const misturar = (a, b, t) => { const x = rgbDe(a), y = rgbDe(b); if (!x || !y) return a;
    return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const lerLocal = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch(e){ return null; } };
  const gravarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
  let prefs = lerLocal("po_prefs") || {};       // da pessoa: tema, fonte, letra
  let aparUni = lerLocal("po_apar") || {};      // do consultório: cor, destaque, passo, inicioSemana, esconderDias
  let logoUni = null, tipoUni = "Consultório";
  const urlFontes = lista => "https://fonts.googleapis.com/css2?" + lista.map(f => "family=" + f.replace(/ /g, "+") + ":wght@400;500;600;700;800").join("&") + "&display=swap";
  function carregarFontes(lista){
    lista.filter(f => f !== "Poppins").forEach(f => {
      const id = "fnt_" + f.replace(/ /g, ""); if (document.getElementById(id)) return;
      const l = document.createElement("link"); l.id = id; l.rel = "stylesheet"; l.href = urlFontes([f]); document.head.appendChild(l);
    });
  }
  const temaEscuro = () => prefs.tema === "Escuro" || (prefs.tema === "Automático" && matchMedia("(prefers-color-scheme: dark)").matches);
  // cores: cada pessoa escolhe as suas (se não escolheu, usa a do consultório ou a Clássico)
  // luminosidade 0 (preto) a 1 (branco); cor clara demais escurece até dar contraste com letra branca
  const luz = h => { const c = rgbDe(h); return c ? (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 : 1; };
  const comContraste = (h, max) => { let c = h; for (let i = 0; i < 20 && luz(c) > max; i++) c = misturar(c, "#000000", .08); return c; };
  const corPessoa = () => comContraste(rgbDe(prefs.cor) ? prefs.cor : PALETAS[0].cor, .5);
  const destPessoa = () => comContraste(rgbDe(prefs.destaque) ? prefs.destaque : PALETAS[0].destaque, .7);
  function aplicarAparencia(){
    const r = document.documentElement, escuro = temaEscuro(), st = r.style;
    r.dataset.tema = escuro ? "escuro" : "claro";
    const f = FONTES.includes(prefs.fonte) ? prefs.fonte : "Poppins"; carregarFontes([f]);
    document.body.style.fontFamily = `"${f}",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
    document.body.classList.toggle("letra-maior", prefs.letra === "Maior");
    document.body.classList.toggle("letra-menor", prefs.letra === "Menor");
    const cor = corPessoa(), dest = destPessoa();
    const base = escuro ? "#1A2124" : "#FFFFFF", M = misturar;
    const v = escuro ? {
      "--azul": M(cor, "#FFFFFF", .22), "--azul-esc": M(cor, "#FFFFFF", .55), "--verde": M(cor, "#FFFFFF", .22),
      "--salvia": M(base, cor, .25), "--salvia2": M(base, cor, .08), "--hover": M(base, cor, .12),
      "--terracota": M(dest, "#FFFFFF", .08), "--pessego": M(base, dest, .2), "--lat": M(cor, "#0B0F12", .55),
      "--cab": M(cor, "#FFFFFF", .6), "--cel": M(base, cor, .07), "--cel-b": M(base, cor, .16), "--cel-bh": M(base, cor, .28), "--cel-bv": M(base, cor, .22),
      "--cel-fl": M("#12171A", cor, .06), "--cel-fd": M("#12171A", cor, .12),
      "--hoje-cel": M(base, dest, .1), "--hoje-fl": M("#12171A", dest, .08), "--hoje-fd": M("#12171A", dest, .16)
    } : {
      "--azul": cor, "--azul-esc": M(cor, "#000000", .25), "--verde": cor,
      "--salvia": M(cor, "#FFFFFF", .88), "--salvia2": M(cor, "#FFFFFF", .94), "--hover": M(cor, "#FFFFFF", .95),
      "--terracota": dest, "--pessego": M(dest, "#FFFFFF", .88), "--lat": cor,
      "--cab": M(cor, "#000000", .2), "--cel": M(cor, "#FFFFFF", .89), "--cel-b": M(cor, "#FFFFFF", .8), "--cel-bh": M(cor, "#FFFFFF", .66), "--cel-bv": M(cor, "#FFFFFF", .75),
      "--cel-fl": M(cor, "#FFFFFF", .86), "--cel-fd": M(cor, "#FFFFFF", .81),
      "--hoje-cel": M(dest, "#FFFFFF", .9), "--hoje-fl": M(dest, "#FFFFFF", .87), "--hoje-fd": M(dest, "#FFFFFF", .8)
    };
    Object.entries(v).forEach(([k, x]) => st.setProperty(k, x));
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", v["--lat"]);
  }
  function aplicarBloqFora(){ document.body.classList.toggle("bloq-fora", !!aparUni.bloquearForaExpediente); }
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => prefs.tema === "Automático" && aplicarAparencia());
  aplicarAparencia();   // já aplica o que ficou salvo neste computador (antes do login)

  // imagem → dataURL reduzida (foto e logo)
  async function reduzirImagem(arq, max, quadrada){
    const img = await carregarImagem(URL.createObjectURL(arq));
    let sx = 0, sy = 0, sw = img.width, sh = img.height;
    if (quadrada){ const m = Math.min(sw, sh); sx = (sw - m) / 2; sy = (sh - m) / 2; sw = sh = m; }
    const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement("canvas");
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const ctx = c.getContext("2d");
    if (quadrada){ ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const w = c.toDataURL("image/webp", .88);
    return w.startsWith("data:image/webp") ? w : c.toDataURL("image/png");
  }
  const corDoc = () => corPessoa();          // cor dos PDFs
  const destDoc = () => destPessoa();
  const logoDoc = h => logoUni ? `<img src="${logoUni}" style="max-height:${h}px;max-width:${h * 3}px;object-fit:contain">` : "";
  // Visual das janelas de impressão (A4, Arial). Base comum + extra de cada documento.
  const estiloImpressao = (extra = "") => { const c = corDoc(); return `<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;line-height:1.45;color:#1F2A2E;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media screen{html{background:#eef1f2}body{max-width:794px;min-height:1050px;margin:24px auto;padding:48px 52px;background:#fff;box-shadow:0 4px 24px rgba(0,0,0,.08)}}
.cab{display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:2px solid ${c};padding-bottom:10px;margin-bottom:22px}
.cab b{font-size:12pt}
.cab small{display:block;color:#6b7478;font-size:8.5pt;margin-top:2px}
.cab img{vertical-align:middle;margin-right:10px;max-height:44px}
h1{font-size:14pt;letter-spacing:.08em;color:${c};text-align:center;margin:6px 0 18px}
h2{font-size:8.5pt;letter-spacing:.1em;text-transform:uppercase;color:${c};border-bottom:1px solid #dde3e4;padding-bottom:4px;margin:20px 0 8px}
p{margin:0 0 10px}
small{color:#6b7478}
.pac{background:#F4F7F7;border-radius:6px;padding:10px 14px;margin-bottom:18px;font-size:9.5pt}
table{width:100%;border-collapse:collapse;font-size:9.5pt}
th{text-align:left;font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#6b7478;border-bottom:1.5px solid ${c};padding:5px 8px}
td{padding:6px 8px;border-bottom:1px solid #e6eaeb;vertical-align:top}
tr{page-break-inside:avoid}
.nada{color:#6b7478;font-style:italic;padding:24px 0;text-align:center}
.ass{width:300px;margin:70px auto 0;text-align:center;font-size:9.5pt;page-break-inside:avoid}
.ass>div:empty{border-top:1px solid #1F2A2E;margin-bottom:6px}
${extra}</style>`; };
  // Cabeçalho escolhido na própria janela do documento: Clínica (logo + nome), Profissional (nome + CRO) ou Nenhum
  // (papel timbrado). Cada tipo de documento lembra a última escolha. A impressora só é chamada no botão "Imprimir".
  const regProf = p => p?.conselho ? esc(p.conselho) + " " + esc(p.registro_conselho || "") + (p.uf_conselho ? "/" + esc(p.uf_conselho) : "") : "";
  function barraCabecalho(chave, temProf, dica = "", pad = [48, 52]){
    let id = "cli"; try { const v = localStorage.getItem(chave); id = v === "nada" || (v === "pro" && temProf) ? v : "cli"; } catch (e) {}
    const cor = corDoc(), [pv, ph] = pad;
    const html = `<style>.barra-id{position:sticky;top:0;z-index:5;margin:-${pv}px -${ph}px 20px;padding:12px 16px 9px;background:#fff;border-bottom:1px solid #e6eaeb;box-shadow:0 2px 10px rgba(31,42,46,.05);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:13px;color:#6b7478}
.barra-id .linha{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:620px;margin:0 auto}
.barra-id .grupo{display:flex;align-items:center;gap:10px}.barra-id .rot{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#8a9397}
.barra-id button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.barra-id .seg{display:inline-flex;background:#eef1f2;border-radius:999px;padding:3px}
.barra-id .seg button{border:0;background:transparent;color:#6b7478;font-weight:600;border-radius:999px;padding:6px 14px;transition:background .15s,color .15s,box-shadow .15s}
.barra-id .seg button.on{background:#fff;color:${cor};box-shadow:0 1px 3px rgba(31,42,46,.15)}
.barra-id .imp{display:inline-flex;align-items:center;gap:7px;border:0;background:${cor};color:#fff;font-weight:600;border-radius:999px;padding:8px 18px;box-shadow:0 2px 6px rgba(31,42,46,.15)}
.barra-id .imp:hover{filter:brightness(1.07)}.barra-id .imp svg{width:16px;height:16px}
.barra-id .dica{display:block;margin-top:8px;text-align:center;font-size:11.5px;color:#9aa3a7}
@media (max-width:440px){.barra-id{padding-left:10px;padding-right:10px}.barra-id .linha{gap:8px}.barra-id .rot{display:none}.barra-id .seg button{padding:6px 10px}.barra-id .imp{padding:8px 14px}}
@media (max-width:400px){.barra-id .imp{font-size:0;gap:0;padding:9px 11px}.barra-id .imp svg{width:18px;height:18px}}
body[data-id=pro] .id-cli,body[data-id=nada] .id-cli,body:not([data-id=pro]) .id-pro{display:none}
body[data-id=nada] .cab,body[data-id=nada] .topo{border-bottom-color:transparent}
[contenteditable]:focus{outline:none}
@media print{.barra-id{display:none}body{zoom:1!important}}
@media screen{body.estreito{margin:0 auto}}</style>
      <div class="barra-id" contenteditable="false"><div class="linha"><div class="grupo"><span class="rot">Cabeçalho</span><div class="seg"><button data-esc="cli" onclick="escId('cli')">Clínica</button>${temProf ? `<button data-esc="pro" onclick="escId('pro')">Profissional</button>` : ""}<button data-esc="nada" onclick="escId('nada')">Nenhum</button></div></div>
        <button class="imp" onclick="print()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7" rx="1"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/></svg>Imprimir</button></div>
        ${dica ? `<span class="dica">${dica}</span>` : ""}</div>
      <script>function escId(m){document.body.dataset.id=m;document.querySelectorAll("[data-esc]").forEach(b=>b.classList.toggle("on",b.dataset.esc===m));try{localStorage.setItem("${chave}",m)}catch(e){}}<\/script>`;
    // celular: a folha A4 encolhe para caber na tela, mas a barra mantém tamanho de toque
    const fim = `<script>escId(document.body.dataset.id);
        (function(){ const b = document.querySelector(".barra-id");
          const ajustar = () => { const s = innerWidth < 860 ? innerWidth / 860 : 1;
            document.body.style.zoom = s < 1 ? s : ""; document.body.classList.toggle("estreito", s < 1);
            b.style.zoom = s < 1 ? 1 / s : ""; b.style.margin = s < 1 ? (-${pv} * s) + "px " + (-${ph} * s) + "px " + (20 * s) + "px" : ""; };
          ajustar(); addEventListener("resize", ajustar); })();<\/script>`;
    return { id, html, fim };
  }
  // topo padrão dos documentos: bloco da clínica e bloco do profissional (só um aparece, conforme a escolha)
  const cabDoc = (prof, direita) => `<div class="cab"><div class="id-cli"><div style="display:flex;align-items:center;gap:12px">${logoDoc(48)}<div><b>${esc(unidade.nome)}</b><small>${unidade.cnes ? "CNES " + esc(unidade.cnes) : ""}</small></div></div></div>
        ${prof?.nome ? `<div class="id-pro"><b>${esc(prof.nome)}</b><small>${regProf(prof)}</small></div>` : ""}<div class="id-vazio"></div>
        <small style="text-align:right">${direita}</small></div>`;
  const CSS_IMP_AGENDA = `td.h{font-weight:700;white-space:nowrap;width:60px}
h2{margin-top:22px}`;
  const CSS_IMP_RECEITA = `.via{font-weight:700;font-size:9pt;letter-spacing:.08em;text-transform:uppercase;margin:20px 0 8px;padding-bottom:3px;border-bottom:1px solid #dde3e4}
.it{margin:0 0 14px;page-break-inside:avoid}
.it .l1{display:flex;align-items:baseline;gap:8px;font-weight:700;font-size:10.5pt}
.it .l1 span:nth-child(2){flex:1;display:flex;align-items:baseline;gap:6px}
.it .l1 span:nth-child(2)::after{content:"";flex:1;border-bottom:1px dotted #9aa3a6}
.it .l1 span:last-child{font-weight:400}
.pos{margin:3px 0 0 22px;color:#3d474b}
.ori{white-space:pre-line;margin-top:22px;padding:10px 14px;border-left:3px solid #dde3e4;font-size:9.5pt}
.lista{margin:0 0 16px;padding-left:22px}.lista li{margin-bottom:6px}
.texto{font-size:11.5pt;line-height:2;text-align:justify;margin:30px 0}
.local{text-align:right;margin-top:30px}`;
  // Orçamento compacto: cabe em 1 folha na maioria dos casos; se não couber, só a tabela de procedimentos
  // se divide (por linha) e o bloco final (valores + declaração + assinaturas) vai inteiro para a página seguinte.
  const CSS_IMP_ORCAMENTO = () => { const c = corDoc(); return `
@page{size:A4;margin:0}
body{font-size:9pt;line-height:1.35}
@media print{body{padding:10mm 12mm;-webkit-box-decoration-break:clone;box-decoration-break:clone}}
@media screen{body{padding:36px 40px}}
.topo{display:flex;justify-content:space-between;align-items:center;gap:14px;border-bottom:2px solid ${c};padding-bottom:8px;margin-bottom:10px}
.marca{display:flex;align-items:center;gap:10px}
.marca b{font-size:11pt}.marca small{display:block;color:#6b7478;font-size:7.5pt;margin-top:1px}
.logo{width:36px;height:36px;border-radius:10px;background:${c};display:grid;place-items:center}.logo svg{width:22px;height:22px}
.num{text-align:right;font-size:7.5pt;color:#6b7478}.num b{display:block;font-size:10.5pt;color:${c};letter-spacing:.06em;margin-bottom:1px}
h1{font-size:11.5pt;margin:2px 0 8px}
h2{font-size:7.5pt;margin:10px 0 5px;padding-bottom:3px}
.pac{display:flex;flex-wrap:wrap;gap:2px 18px;padding:6px 12px;margin-bottom:6px;font-size:8.5pt}
.odo{border:1px solid #e6eaeb;border-radius:8px;padding:6px 4px}
.lin{display:flex;justify-content:center}
.meia{flex:1;display:flex;justify-content:flex-start;gap:1px;padding:0 5px}
.meia.esq{justify-content:flex-end;border-right:1.5px solid #c9d1d3}
.d{display:flex;flex-direction:column;align-items:center;gap:1px;width:27px}
.d img,.d svg{width:23px;height:auto;display:block}
.n{font-size:6.5pt;font-weight:700;color:#6b7478;border:1px solid transparent;border-radius:4px;padding:0 2px;min-width:18px;text-align:center}
.sep{border-top:1.5px solid #c9d1d3;margin:4px 4%}
.leg{display:flex;flex-wrap:wrap;align-items:center;gap:3px 5px;font-size:7pt;color:#3d474b;margin:5px 0 2px}
.leg i{display:inline-block;width:9px;height:9px;border-radius:2px;border:2px solid transparent;margin-left:5px}
.leg .sp{flex:0 0 10px}
table{font-size:8.5pt}
td{padding:3px 8px}
tr.et{page-break-after:avoid;break-after:avoid}
tr.et td{background:#F4F7F7;font-weight:700;font-size:8.5pt;border-bottom:none;padding-top:4px;padding-bottom:4px}
tr:not(.et) td:first-child{padding-left:16px}
td.loc{color:#6b7478;font-size:8pt;white-space:nowrap}
td.v{text-align:right;white-space:nowrap;width:100px}
td.cob{color:#1e8e4e;font-weight:700}
.fim{page-break-inside:avoid;break-inside:avoid}
.resumo{display:flex;align-items:flex-start;border:1px solid #e6eaeb;border-radius:8px;margin-top:10px;padding:7px 0}
.resumo .val{flex:0 0 36%;padding:0 12px;border-right:1px solid #e6eaeb}
.resumo .val:only-child{flex:1;border-right:none}
.resumo .pag{flex:1;padding:0 12px}
.fps{display:flex;gap:14px}
.fps .fp{flex:1;border-top:none;margin-top:2px}
.l{display:flex;justify-content:space-between;gap:10px;padding:1px 0}
.l.tot{border-top:1.5px solid ${c};margin-top:4px;padding-top:5px;font-size:10pt}.l.tot b{color:${c};font-size:11.5pt}
.fp{border-top:1px solid #e6eaeb;padding:4px 0 1px;margin-top:4px;font-size:8.5pt}
.fp>b{display:block;font-size:8pt}.fp small{color:#1e8e4e}
.obs{margin-top:8px;font-size:8.5pt;padding:5px 10px;border-left:3px solid #dde3e4}
.decl{margin-top:10px;font-size:7.5pt;line-height:1.4;text-align:justify;color:#3d474b;background:#F9FAFA;border-radius:8px;padding:8px 11px}
.decl .data{margin-top:8px}
.ass{width:auto;display:flex;gap:40px;margin:34px 0 0;font-size:8.5pt}
.ass>div{flex:1;border-top:1px solid #1F2A2E;padding-top:4px}
.tit-prof{font-size:8pt;color:#3d474b}
.rod{margin-top:10px;text-align:center;font-size:7pt;color:#6b7478}`; };
  const htmlAvatar = (nome, foto) => foto ? `<img src="${foto}" alt="">` : esc(iniciais(nome));
  function mostrarIdentidade(){
    $("latAvatar").innerHTML = htmlAvatar(usuario.nome, usuario.foto);
    $("latLogo").classList.toggle("com-logo", !!logoUni);
    if (logoUni) $("latLogo").innerHTML = `<img src="${logoUni}" alt="">`;
    else if ($("latLogo").querySelector("img")) $("latLogo").innerHTML = MARCA_SVG;
  }
  const iniciais = n => (n || "?").trim().split(/\s+/).map(p => p[0]).slice(0,2).join("").toUpperCase();
  function idade(dn){
    if (!dn) return "";
    const n = new Date(dn + "T00:00"), h = new Date();
    let a = h.getFullYear() - n.getFullYear();
    if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) a--;
    return a + (a === 1 ? " ano" : " anos");
  }
  const nomeCid = c => c ? (c.nome_social || c.nome) : "-";

  function mostrar(tela){
    ["telaLogin","telaUnidade","telaSistema"].forEach(t => $(t).classList.toggle("oculto", t !== tela));
    document.body.classList.toggle("logado", tela === "telaSistema");   // "Mouse pelo dedo" só aparece dentro do sistema
    if (tela !== "telaSistema") desligarMouseGesto();
    // Esconde a splash ao navegar para qualquer tela real
    const s = $("telaSplash");
    if (s && !s.classList.contains("oculto")){ s.classList.add("sumir"); setTimeout(() => s.classList.add("oculto"), 360); }
  }

  // ================= LOGIN =================
  $("formLogin").addEventListener("submit", async ev => {
    ev.preventDefault();
    $("btnEntrar").disabled = true;
    $("msgLogin").className = "msg"; $("msgLogin").textContent = "Entrando...";
    const { data, error } = await sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("senha").value });
    $("btnEntrar").disabled = false;
    if (error){ $("msgLogin").className = "msg erro"; $("msgLogin").textContent = "E-mail ou senha incorretos."; return; }
    $("msgLogin").textContent = "";
    carregarUsuario(data.user);
  });

  async function carregarUsuario(user){
    let { data: prof, error } = await sb.from("profissionais").select("id, nome, admin, ativo, preferencias, foto").eq("id", user.id).maybeSingle();
    if (error) ({ data: prof, error } = await sb.from("profissionais").select("id, nome, admin, ativo").eq("id", user.id).maybeSingle());   // modulo20 ainda não rodado
    if (error || !prof || !prof.ativo){
      // ainda não aprovado? mostra a situação do pedido
      let { data: sol, error: eSol } = await sb.from("solicitacoes_acesso").select("status, motivo_recusa, unidade_id").eq("id", user.id).maybeSingle();
      if (eSol) ({ data: sol } = await sb.from("solicitacoes_acesso").select("status, motivo_recusa").eq("id", user.id).maybeSingle());
      await sb.auth.signOut(); mostrar("telaLogin");
      $("msgLogin").className = "msg erro";
      $("msgLogin").textContent = prof && !prof.ativo ? "Seu acesso foi desativado. Fale com o administrador."
        : sol?.status === "Pendente" ? (sol.unidade_id ? "Seu pedido foi para o chefe do consultório. Assim que ele aprovar, você já consegue entrar."
          : "Seu pedido de acesso está aguardando a aprovação do administrador.")
        : sol?.status === "Recusado" ? "Seu pedido de acesso foi recusado." + (sol.motivo_recusa ? " Motivo: " + sol.motivo_recusa : "")
        : "Seu login existe, mas você ainda não foi liberado como profissional.";
      return;
    }
    usuario = prof;
    if (prof.preferencias){ prefs = prof.preferencias; gravarLocal("po_prefs", prefs); aplicarAparencia(); }
    // pronome informado no cadastro: passa para as preferências no primeiro login
    if (!prefs.pronome && user.user_metadata?.pronome){ prefs.pronome = user.user_metadata.pronome; gravarLocal("po_prefs", prefs);
      sb.rpc("salvar_preferencias", { p_pref: prefs }).then(() => {}); }
    const lerLots = campos => sb.from("lotacoes").select(campos).eq("profissional_id", user.id).eq("ativo", true);
    let { data: lots, error: eLot } = await lerLots("cbo_descricao, perfil, admin, acessos, agenda_todos, unidades(id, nome, cnes, acessos)");
    if (eLot) ({ data: lots, error: eLot } = await lerLots("cbo_descricao, perfil, admin, unidades(id, nome, cnes)"));   // modulo23 ainda não rodado
    if (eLot) ({ data: lots } = await lerLots("cbo_descricao, perfil, unidades(id, nome, cnes)"));   // modulo18 ainda não rodado
    $("ola").innerHTML = "Olá, " + esc(prof.nome.split(" ")[0]) + (prof.admin ? '<span class="tag">Administrador</span>' : "");
    const lista = minhasLots = lots || [];
    $("lotacoes").innerHTML = lista.length
      ? lista.map((l, i) => `<div class="lot" data-i="${i}"><b>${esc(l.unidades?.nome)}</b>
          <span>${esc(l.cbo_descricao ?? l.perfil)}${l.unidades?.cnes ? " · CNES " + esc(l.unidades.cnes) : ""}</span></div>`).join("")
      : '<div class="lot"><span>Nenhuma lotação cadastrada.</span></div>';
    document.querySelectorAll("#lotacoes .lot[data-i]").forEach(el => el.onclick = () => entrarNaUnidade(lista[el.dataset.i]));
    if (lista.length === 1) entrarNaUnidade(lista[0]); else mostrar("telaUnidade");
  }

  async function entrarNaUnidade(lot){
    unidade = lot.unidades;

    // permissões: plano do consultório ∩ o que o chefe liberou para o usuário
    usuario.chefe = !!(lot.admin ?? usuario.admin);
    const plano = lot.unidades?.acessos?.length ? lot.unidades.acessos : MODULOS.map(x => x[0]);
    const lib   = lot.acessos?.length           ? lot.acessos           : MODULOS.map(x => x[0]);
    usuario.acessos   = plano.filter(m => usuario.chefe || lib.includes(m));
    usuario.agendaToda = !!lot.agenda_todos;
    usuario.adminUni   = usuario.chefe || usuario.acessos.includes("configuracoes");

    // dispara carregamentos em paralelo (sem bloquear a tela ainda)
    carregarConfigUnidade();
    catalogo = null; financas = null;
    financasPronto = Promise.all([(async () => {
        await carregarCatalogo();
        if (usuario.adminUni && catalogo && !catalogo.length) await carregarDadosFin();
        return carregarFinancas();
      })(),
      sb.from("procedimentos_odonto").select("etapa").limit(1).then(r => { etapaOk = !r.error; })]);

    // profissionais da unidade (agenda e fila) — aguarda antes de montar o select
    const { data } = await sb.from("lotacoes")
      .select("cbo_descricao, perfil, profissionais(id, nome)")
      .eq("unidade_id", unidade.id).eq("ativo", true);
    const vistos = new Set();
    colegas = (data || [])
      .filter(l => l.profissionais && !vistos.has(l.profissionais.id) && vistos.add(l.profissionais.id))
      .map(l => ({ id: l.profissionais.id, nome: l.profissionais.nome, funcao: l.cbo_descricao ?? l.perfil }))
      .sort((a, b) => a.nome.localeCompare(b.nome));

    const listaAg = usuario.agendaToda ? colegas : colegas.filter(c => c.id === usuario.id);
    $("profAgenda").innerHTML = listaAg.map(c => `<option value="${c.id}">${esc(c.nome)} — ${esc(c.funcao)}</option>`).join("");
    if (!listaAg.some(c => c.id === usuario.id) && !usuario.agendaToda)
      $("profAgenda").insertAdjacentHTML("beforeend", `<option value="${usuario.id}">${esc(usuario.nome)}</option>`);
    $("profAgenda").value = listaAg.some(c => c.id === usuario.id) || !usuario.agendaToda ? usuario.id : (listaAg[0]?.id ?? "");
    $("diaAgenda").value = hojeISO();
    pacientePendente = null;

    // aguarda config antes de abrir — evita piscar telas intermediárias
    await configPronto;

    // só agora mostra o sistema (tela única, sem piscadas)
    $("topoUnidade").textContent = unidade.nome;
    $("topoUsuario").textContent = lot.cbo_descricao ?? lot.perfil;
    $("latNome").textContent = usuario.nome.split(" ")[0]; $("latNome").title = usuario.nome;
    mostrarIdentidade();   // logoUni já veio de carregarConfigUnidade (não zerar aqui)
    $("telaSistema").classList.toggle("recolhido", !!lerLocal("po_recolhido")); posicionarEngrenagem();
    document.querySelectorAll("nav.abas a[data-aba]").forEach(a => a.classList.toggle("sem-acesso", !podeAba(a.dataset.aba)));
    mostrar("telaSistema");

    if (usuario.admin || usuario.chefe){
      contarPedidos();
      clearInterval(window._timerPedidos);
      window._timerPedidos = setInterval(contarPedidos, 60000);
    }

    clearInterval(window._timerPainel);
    window._timerPainel = setInterval(() => {
      if (!$("abaAgenda").classList.contains("oculto") && $("fundoModal").classList.contains("oculto") && !agCarregando)
        carregarAgenda();
    }, 60000);

    carregarLembretes();
    clearInterval(window._timerLembretes);
    window._timerLembretes = setInterval(carregarLembretes, 300000);

    abrirAba(["agenda", "cidadaos", "planos"].find(podeAba) || "config");
  }
  function alternarMenu(forcar){ const t = $("telaSistema"); t.classList.toggle("menu-aberto", typeof forcar === "boolean" ? forcar : !t.classList.contains("menu-aberto")); }
  function recolherLateral(){ const r = !$("telaSistema").classList.contains("recolhido");
    $("telaSistema").classList.toggle("recolhido", r); gravarLocal("po_recolhido", r); posicionarEngrenagem(); }
  // Com a aba recolhida (fora do celular), a engrenagem desce para logo acima do botão de sair
  function posicionarEngrenagem(){
    const eng = $("linkConfig"), baixo = $("telaSistema").classList.contains("recolhido") && !matchMedia("(max-width:700px), (orientation:landscape) and (max-height:500px)").matches;
    if (baixo) document.querySelector(".lat-perfil").insertBefore(eng, document.querySelector(".lat-sair"));
    else document.querySelector(".lat-dev").appendChild(eng);
  }
  matchMedia("(max-width:700px), (orientation:landscape) and (max-height:500px)").addEventListener("change", posicionarEngrenagem);

  async function sair(){
    fecharSemanaDeitada();   // a semana deitada fica por cima de tudo: fecha antes de voltar ao login
    await sb.auth.signOut();
    usuario = unidade = null; $("senha").value = "";
    mostrar("telaLogin");
  }

  // ================= PERMISSÕES =================
  const MODULOS = [["agenda", "Agenda"], ["pacientes", "Pacientes"], ["prontuario", "Prontuário"], ["financeiro", "Financeiro"], ["configuracoes", "Configurações"]];
  const pode = m => !usuario?.acessos || usuario.acessos.includes(m);
  const podeAba = aba => ({ agenda: pode("agenda"), fila: pode("agenda"), cidadaos: pode("pacientes") || pode("prontuario"),
    planos: pode("financeiro"), atendimento: pode("prontuario") })[aba] ?? true;

  // ================= ABAS =================
  // ---- Navegação: lembrar de onde a folha de rosto foi aberta ----
  let voltarPara = null, scrollLista = 0;
  // abre a folha de rosto lembrando a tela de origem
  function irProntuario(id, origem){
    const y = window.scrollY;
    abrirAba("cidadaos", origem ? false : true);
    $("abaCidadaos").classList.remove("oculto");
    document.querySelectorAll("nav.abas a").forEach(a => a.classList.toggle("ativa", a.dataset.aba === "cidadaos"));
    voltarPara = origem ? { ...origem, y } : null;
    abrirProntuario(id);
  }
  function voltarDoProntuario(){
    const v = voltarPara; voltarPara = null; prontuarioId = null; subPilhaPront = [];
    if (!v){ secaoCid("secLista"); buscar(); requestAnimationFrame(() => window.scrollTo(0, scrollLista)); return; }
    secaoCid("secLista");
    abrirAba(v.aba, false);
    requestAnimationFrame(() => window.scrollTo(0, v.y || 0));
    if (v.depois) v.depois();
  }

  // ================= AVISO DE ATUALIZAÇÃO =================
  // Compara a versão deste código (meta "versao-app") com a do arquivo publicado.
  // Quando for diferente, desce um balão no topo pedindo para atualizar.
  var versaoAtual = (document.querySelector('meta[name="versao-app"]') || {}).content || "";
  var checandoVersao = false, ultimaChecagem = 0;

  async function versaoPublicada(){
    const r = await fetch(location.pathname + "?v=" + Date.now(), { cache: "no-store", headers: { Range: "bytes=0-4095" } });
    if (!r.ok && r.status !== 206) return null;
    const ler = t => (t.match(/<meta\s+name="versao-app"\s+content="([^"]*)"/) || [])[1] || null;
    if (!r.body) return ler(await r.text());
    const rd = r.body.getReader(), dec = new TextDecoder(); let txt = "", v = null;
    while (!v && txt.length < 20000){
      const { done, value } = await rd.read(); if (done) break;
      txt += dec.decode(value, { stream: true }); v = ler(txt);
    }
    try { rd.cancel(); } catch(e){}
    return v;
  }

  async function checarAtualizacao(forcar){
    if (checandoVersao || !versaoAtual || !navigator.onLine) return;
    if (document.getElementById("balaoAtualiza")) return;          // já está avisando
    if (forcar !== true && Date.now() - ultimaChecagem < 15000) return;
    checandoVersao = true; ultimaChecagem = Date.now();
    try {
      const nova = await versaoPublicada();
      if (nova && nova !== versaoAtual) mostrarBalaoAtualiza();
    } catch(e){}
    checandoVersao = false;
  }

  function mostrarBalaoAtualiza(){
    let b = document.getElementById("balaoAtualiza");
    if (!b){
      b = document.createElement("div"); b.id = "balaoAtualiza";
      b.innerHTML = `<div class="txt"><b>Nova atualização disponível</b><span>Toque para atualizar o aplicativo</span></div>
        <button id="balaoAtualizaBtn">Atualizar</button>`;
      document.body.appendChild(b);
      $("balaoAtualizaBtn").onclick = async () => {
        $("balaoAtualizaBtn").disabled = true; $("balaoAtualizaBtn").textContent = "Atualizando...";
        try {
          if ("serviceWorker" in navigator) (await navigator.serviceWorker.getRegistrations()).forEach(r => r.unregister());
          if (window.caches) (await caches.keys()).forEach(k => caches.delete(k));
        } catch(e){}
        location.reload();
      };
    }
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add("on")));
  }

  setTimeout(() => checarAtualizacao(true), 3000);
  setInterval(() => checarAtualizacao(), 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checarAtualizacao(true); });

  // ================= BOTÃO VOLTAR DO CELULAR =================
  // Cada toque em voltar desfaz um passo (janela, prontuário, aba anterior).
  // Na última tela, pergunta se quer mesmo sair do aplicativo.
  var subPilhaPront = [], abaAtual = null, abaPilha = [], voltarArmado = false, saindoApp = false;

  // O Chrome do celular ignora entradas de histórico criadas sem toque do usuário.
  // Por isso, a cada toque o app garante uma "reserva" de entradas (até RESERVA_VOLTAR) de uma vez,
  // e cada botão voltar consome uma delas, sem precisar criar nada na hora de voltar.
  const RESERVA_VOLTAR = 25;
  function armarVoltar(){
    if (saindoApp) return;
    const n = (history.state && typeof history.state.n === "number") ? history.state.n : 0;
    if (n >= 12) return;                          // ainda tem reserva suficiente
    if (!voltarArmado){ voltarArmado = true; history.replaceState({ po: "base", n: 0 }, ""); }
    for (let k = n + 1; k <= RESERVA_VOLTAR; k++) history.pushState({ po: "guarda", n: k }, "");
  }
  ["click", "pointerup", "touchend", "keydown"].forEach(ev =>
    document.addEventListener(ev, armarVoltar, { capture: true, passive: true }));

  // devolve true se voltou/fechou alguma coisa; false se não há mais para onde voltar
  function tratarVoltar(){
    const conf = document.getElementById("confSair");
    if (conf){ conf.remove(); return true; }
    const lem = document.querySelector(".lem-modal-bg");
    if (lem){ lem.remove(); return true; }
    if (!$("fundoModal").classList.contains("oculto")){ fecharModal(); return true; }
    if (agDeit && $("telaSistema").classList.contains("menu-aberto")){ alternarMenu(false); return true; }   // menu aberto sobre a semana: fecha só o menu
    if (agDeit){ fecharSemanaDeitada(); return true; }   // semana deitada aberta: "voltar" fecha ela
    if ($("telaSistema").classList.contains("oculto")) return false;
    if ($("telaSistema").classList.contains("menu-aberto")){ alternarMenu(false); return true; }
    if (document.body.classList.contains("plano-ativo") && $("pl_voltar")){ $("pl_voltar").click(); return true; }
    if (!$("abaCidadaos").classList.contains("oculto")){
      if (!$("secForm").classList.contains("oculto")){ fecharForm(); return true; }
      if (!$("secProntuario").classList.contains("oculto")){
        // dentro da ficha: volta pela aba anterior (Exames, Fotos, Odontograma...) antes de sair dela
        if (prontuarioAba !== "menu" && prontuarioId){ abrirProntuario(prontuarioId, "menu"); return true; }
        subPilhaPront = [];
        voltarDoProntuario(); return true;
      }
    }
    if (abaPilha.length){ abrirAba(abaPilha[abaPilha.length - 1]); return true; }
    return false;
  }

  function perguntarSair(){
    const bg = document.createElement("div");
    bg.id = "confSair";
    bg.style.cssText = "position:fixed;inset:0;z-index:1000;background:rgba(20,32,36,.5);display:flex;align-items:center;justify-content:center;padding:20px";
    bg.innerHTML = `<div style="background:var(--cartao);color:var(--texto);border-radius:16px;padding:22px 20px;width:100%;max-width:320px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.25)">
      <div style="font-size:15.5px;font-weight:600;margin-bottom:6px">Sair do aplicativo?</div>
      <div style="font-size:13px;color:var(--suave);margin-bottom:18px">Você chegou na primeira tela.</div>
      <div style="display:flex;gap:10px">
        <button class="sec" id="confSairNao" style="flex:1">Ficar</button>
        <button id="confSairSim" style="flex:1">Sair</button>
      </div></div>`;
    document.body.appendChild(bg);
    $("confSairNao").onclick = () => bg.remove();
    $("confSairSim").onclick = () => {
      bg.remove();
      saindoApp = true;
      const n = (history.state && history.state.n) || 0;
      if (n > 0) history.go(-n);            // volta para a entrada inicial do histórico
      setTimeout(() => { try { window.close(); } catch(e){} }, 120);
      setTimeout(() => {                    // se o celular não deixou fechar, continua no app
        saindoApp = false; voltarArmado = false; armarVoltar();
        aviso("Para sair, use o botão Início do celular.");
      }, 700);
    };
  }

  window.addEventListener("popstate", () => {
    if (saindoApp) return;
    const tratado = tratarVoltar();
    if (!tratado) perguntarSair();
  });

  // carregar=false só mostra a aba como estava (sem recarregar), usado pelo "Voltar"
  function abrirAba(nome, carregar = true){
    if (!podeAba(nome)) return;
    // semana deitada aberta: escolher a Agenda no menu só fecha o menu; outra aba fecha a semana e volta ao celular em pé
    if (agDeit && nome !== "agenda") fecharSemanaDeitada();
    // lembra a aba anterior (usado pelo botão voltar do celular)
    if (abaAtual && abaAtual !== nome){
      if (abaPilha[abaPilha.length - 1] === nome) abaPilha.pop();
      else { abaPilha.push(abaAtual); if (abaPilha.length > 30) abaPilha.shift(); }
    }
    abaAtual = nome;
    checarAtualizacao();
    alternarMenu(false);
    // Remove classe do plano ao trocar de aba
    document.body.classList.remove("plano-ativo");
    if (carregar) voltarPara = null;
    document.querySelectorAll("nav.abas a").forEach(a => a.classList.toggle("ativa", a.dataset.aba === (nome === "fila" && tipoUni !== "Unidade de saúde" ? "agenda" : nome)));
    $("linkConfig").classList.toggle("ativa", nome === "config");
    $("abaInicio").classList.toggle("oculto", nome !== "inicio");
    $("abaFila").classList.toggle("oculto", nome !== "fila");
    $("abaPlanos").classList.toggle("oculto", nome !== "planos");
    $("abaAgenda").classList.toggle("oculto", nome !== "agenda");
    $("abaCidadaos").classList.toggle("oculto", nome !== "cidadaos");
    $("abaAtendimento").classList.toggle("oculto", nome !== "atendimento");
    $("abaConfig").classList.toggle("oculto", nome !== "config");
    if (nome === "agenda" && MQ_DEIT.matches) abrirSemanaDeitada(true);   // celular deitado: a Agenda já abre na semana inteira
    $("abaAcomp").classList.toggle("oculto", nome !== "acomp");
    if (!carregar) return;
    if (nome === "inicio") carregarPainel();
    if (nome === "planos") abrirPlanos();
    if (nome === "acomp") abrirAcomp();
    if (nome === "config") abrirConfig();
    if (nome === "fila") carregarFila();
    if (nome === "agenda") carregarAgenda();
    if (nome === "cidadaos"){ prontuarioId = null; fecharForm(); buscar(); }
  }

  // ================= JANELA =================
  function abrirModal(html, largo){ $("modal").className = "modal" + (largo ? " largo-m" : ""); $("modal").style.maxWidth = "";
    $("fundoModal").classList.remove("centro-v");
    $("modal").innerHTML = html; $("fundoModal").classList.remove("oculto"); }

  // aviso rápido embaixo da tela
  function aviso(t){
    let el = $("toast"); if (!el){ el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
    el.textContent = t; el.classList.add("on"); clearTimeout(aviso._t); aviso._t = setTimeout(() => el.classList.remove("on"), 3200);
  }
  async function copiarTexto(t){
    try { await navigator.clipboard.writeText(t); return true; }
    catch(e){
      const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch(x){}
      ta.remove(); return ok;
    }
  }
  function fecharModal(){ $("fundoModal").classList.add("oculto"); $("modal").innerHTML = ""; }

  // pergunta de confirmação no meio da tela · "Sim" já selecionado: Enter confirma, Esc cancela
  // html (opcional): conteúdo rico já escapado, usado no lugar do texto simples
  function confirmar(texto, { sim = "Sim", nao = "Não", html = null, classe = "" } = {}){
    return new Promise(res => {
      const fundo = document.createElement("div"); fundo.className = "fundo-conf";
      fundo.innerHTML = `<div class="conf ${classe}" role="alertdialog" aria-modal="true"><p></p><div class="acoes"><button class="sec"></button><button></button></div></div>`;
      const [bNao, bSim] = fundo.querySelectorAll("button");
      if (html != null) fundo.querySelector("p").outerHTML = `<div class="conf-corpo">${html}</div>`;
      else fundo.querySelector("p").textContent = texto;
      bNao.textContent = nao; bSim.textContent = sim;
      const antes = document.activeElement;
      const fim = r => { document.removeEventListener("keydown", tecla, true); fundo.remove(); try { antes?.focus?.(); } catch(e){} res(r); };
      const tecla = e => {
        if (e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); fim(document.activeElement !== bNao); }
        else if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); fim(false); }
        else if (e.key === "Tab" || e.key === "ArrowLeft" || e.key === "ArrowRight"){ e.preventDefault(); e.stopPropagation(); (document.activeElement === bSim ? bNao : bSim).focus(); }
      };
      bSim.onclick = () => fim(true); bNao.onclick = () => fim(false);
      fundo.onclick = e => { if (e.target === fundo) fim(false); };
      document.addEventListener("keydown", tecla, true);
      document.body.appendChild(fundo); bSim.focus();
    });
  }

  // Componente: escolher cidadão dentro da janela
  let cidadaoEscolhido = null;
  function htmlEscolherCidadao(){
    return `<label class="obrig">Paciente</label>
      <div id="boxBuscaCid"><input id="buscaCid" placeholder="Digite nome ou CPF" autocomplete="off">
      <div id="resCid" class="resultados oculto"></div>
      <button type="button" class="sec mini" id="novoCidAbrir" style="margin-top:6px">+ Paciente novo</button></div>
      <div id="novoCidBox" class="bloco oculto" style="margin-top:6px;padding:10px 12px">
        <div class="grade"><div style="grid-column:1/-1"><label style="margin-top:0" class="obrig">Nome completo</label><input id="nc_nome"></div>
          <div><label class="obrig">Nascimento</label><input id="nc_nasc" type="date"></div>
          <div><label class="obrig">Sexo</label><select id="nc_sexo"><option value=""></option><option>Feminino</option><option>Masculino</option><option>Ignorado</option></select></div>
          <div style="grid-column:1/-1"><label>Telefone (WhatsApp)</label><input id="nc_tel" inputmode="tel" placeholder="(92) 99999-9999"></div></div>
        <div id="nc_msg" class="msg"></div>
        <div class="acoes" style="margin-top:4px"><button type="button" class="sec mini" id="nc_cancela">Cancelar</button><button type="button" class="mini" id="nc_ok">Cadastrar e escolher</button></div>
      </div>
      <div id="cidEscolhido" class="escolhido oculto"></div>`;
  }
  function ligarEscolherCidadao(pre){
    cidadaoEscolhido = null;
    let t;
    const escolher = c => {
      cidadaoEscolhido = c;
      $("boxBuscaCid").classList.add("oculto");
      $("cidEscolhido").classList.remove("oculto");
      $("cidEscolhido").innerHTML = `<div><b>${esc(nomeCid(c))}</b><br>
        <span style="font-size:12px;color:var(--suave)">${esc(idade(c.data_nascimento))}</span></div>
        <button type="button" class="sec mini" id="trocarCid">Trocar</button>`;
      $("novoCidBox").classList.add("oculto");
      $("trocarCid").onclick = () => { cidadaoEscolhido = null; $("cidEscolhido").classList.add("oculto");
        $("boxBuscaCid").classList.remove("oculto"); $("buscaCid").focus(); };
    };
    // cadastro rápido, sem sair da janela
    const abrirNovo = nome => { $("boxBuscaCid").classList.add("oculto"); $("novoCidBox").classList.remove("oculto");
      $("nc_nome").value = nome || ""; setTimeout(() => $(nome ? "nc_nasc" : "nc_nome").focus(), 30); };
    $("novoCidAbrir").onclick = () => abrirNovo(/\d/.test($("buscaCid").value) ? "" : $("buscaCid").value.trim());
    $("nc_cancela").onclick = () => { $("novoCidBox").classList.add("oculto"); $("boxBuscaCid").classList.remove("oculto"); };
    $("nc_ok").onclick = async () => {
      const m = t => { $("nc_msg").className = "msg erro"; $("nc_msg").textContent = t; };
      const nome = $("nc_nome").value.trim().replace(/\s+/g, " ");
      if (nome.split(" ").length < 2) return m("Escreva nome e sobrenome.");
      if (!$("nc_nasc").value || $("nc_nasc").value > hojeISO()) return m("Informe a data de nascimento.");
      if (!$("nc_sexo").value) return m("Escolha o sexo.");
      $("nc_ok").disabled = true;
      const { data, error } = await sb.from("cidadaos").insert({ unidade_id: unidade.id, nome, data_nascimento: $("nc_nasc").value,
        sexo: $("nc_sexo").value, telefone: $("nc_tel").value.trim() || null, ativo: true }).select("id, nome, nome_social, data_nascimento, telefone").single();
      $("nc_ok").disabled = false;
      if (error) return m("Erro: " + error.message);
      escolher(data);
    };
    $("buscaCid").addEventListener("input", () => { clearTimeout(t); t = setTimeout(async () => {
      const termo = $("buscaCid").value.trim();
      if (termo.length < 2){ $("resCid").classList.add("oculto"); return; }
      const dados = await consultaCidadaos(termo, 15);
      $("resCid").classList.remove("oculto");
      $("resCid").innerHTML = dados.length ? dados.map(c => `<div class="item" data-id="${c.id}">
          <div class="avatar">${esc(iniciais(nomeCid(c)))}</div>
          <div class="dados"><b>${esc(nomeCid(c))}</b><span>${esc(idade(c.data_nascimento))} · ${dataBR(c.data_nascimento)}</span></div></div>`).join("")
        : `<div class="vazio" style="padding:12px">Nenhum paciente com esse nome. <a href="#" id="nc_link" style="color:var(--azul);font-weight:700">Cadastrar agora</a></div>`;
      if ($("nc_link")) $("nc_link").onclick = e => { e.preventDefault(); abrirNovo(/\d/.test(termo) ? "" : termo); };
      $("resCid").querySelectorAll(".item").forEach(el => el.onclick = () => escolher(dados.find(c => c.id === el.dataset.id)));
    }, 250); });
    if (pre?.id) escolher(pre); else setTimeout(() => $("buscaCid").focus(), 50);
  }

  // ================= AGENDA (semana) =================
  let PASSO = 30;
  const TIPOS = ['Consulta','Primeira consulta odontológica','Retorno','Procedimento','Urgência','Avaliação'];
  const DIAS_CURTO = ["DOM","SEG","TER","QUA","QUI","SEX","SÁB"];
  const DIAS_NOME = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
  const TURNOS = ["Manhã","Tarde","Noite"];
  const ESCALA_PADRAO = { dias: [[0,0,0],[1,1,0],[1,1,0],[1,1,0],[1,1,0],[1,1,0],[1,0,0]],
    turnos: [{ ini:"08:00", fim:"12:00" }, { ini:"14:00", fim:"18:00" }, { ini:"18:00", fim:"22:00" }] };
  const ROTULO_AG = { "Cidadão presente":"Chegou" };
  const rotuloAg = st => ROTULO_AG[st] || st;
  const LEGENDA_AG = ["Avisado","Confirmado","Cidadão presente","Em atendimento","Atendido","Faltou"];
  let escalaAgenda = null, escalaColuna = false, configPronto = Promise.resolve();
  const escala = () => escalaAgenda || ESCALA_PADRAO;
  const isoDe = d => new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const somaDias = (iso, n) => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return isoDe(d); };
  const diaSemana = iso => new Date(iso + "T12:00").getDay();
  const primeiroDia = () => aparUni.inicioSemana === 1 ? 1 : 0;   // semana começa no domingo (0) ou na segunda (1)
  const inicioSemana = iso => somaDias(iso, -((diaSemana(iso) - primeiroDia() + 7) % 7));
  const minDe = h => +h.slice(0,2)*60 + +h.slice(3,5);
  const hDe = m => String(Math.floor(m/60)).padStart(2,"0") + ":" + String(m%60).padStart(2,"0");
  const temAtendimento = dow => escala().dias[dow].some(Boolean);
  function horarioAberto(dow, h){
    const m = minDe(h), e = escala();
    return e.dias[dow].some((on, i) => on && m >= minDe(e.turnos[i].ini) && m < minDe(e.turnos[i].fim));
  }

  const ehCelular = () => matchMedia("(max-width:700px), (orientation:landscape) and (max-height:500px)").matches;
  function mudarDia(n){ const cel = ehCelular(); $("diaAgenda").value = somaDias($("diaAgenda").value || hojeISO(), n * (cel ? 1 : 7)); mcMes = null; carregarAgenda(cel); }   // computador: de semana em semana; celular: de dia em dia
  function irHoje(){ $("diaAgenda").value = hojeISO(); mcMes = null; carregarAgenda(ehCelular()); }
  function irParaDia(d){ $("diaAgenda").value = d; if (agDeit) alternarMenu(false);
    if ($("abaAgenda").classList.contains("oculto")) abrirAba("agenda"); else carregarAgenda(); }

  // ---- mini calendário da lateral ----
  let mcMes = null;   // "AAAA-MM" mostrado (null = o mês do dia da agenda)
  function desenharMiniCal(){
    const ref = $("diaAgenda").value || hojeISO(), mes = mcMes || ref.slice(0, 7), hoje = hojeISO();
    const ini1 = mes + "-01", sem = inicioSemana(ref), fimSem = somaDias(sem, 6), p0 = inicioSemana(ini1);
    const nomeMes = new Date(ini1 + "T12:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const letras = ["D","S","T","Q","Q","S","S"], ordem = [...Array(7)].map((_, i) => (i + primeiroDia()) % 7);
    let html = `<div class="mc-topo"><button data-mc="-1" title="Mês anterior">‹</button><b>${nomeMes.replace(/^./, x => x.toUpperCase())}</b><button data-mc="1" title="Próximo mês">›</button></div>
      <div class="mc-grade">${ordem.map(i => `<div class="mc-sem">${letras[i]}</div>`).join("")}`;
    for (let k = 0; k < 42; k++){
      const d = somaDias(p0, k);
      if (k === 35 && d.slice(0, 7) !== mes) break;
      const naSemana = d >= sem && d <= fimSem;
      html += `<div class="mc-dia${d.slice(0,7) !== mes ? " fora" : ""}${naSemana ? " nasem" : ""}${d === sem ? " ini" : ""}${d === fimSem ? " fim" : ""}${d === hoje ? " hoje" : ""}" data-dia="${d}"><span>${+d.slice(8)}</span></div>`;
    }
    $("miniCal").innerHTML = html + "</div>";
    $("miniCal").querySelectorAll("[data-mc]").forEach(b => b.onclick = () => {
      const d = new Date(mes + "-15T12:00"); d.setMonth(d.getMonth() + +b.dataset.mc); mcMes = isoDe(d).slice(0, 7); desenharMiniCal(); });
    $("miniCal").querySelectorAll("[data-dia]").forEach(el => el.onclick = () => { mcMes = null; irParaDia(el.dataset.dia); });
  }

  // ---- calendário flutuante de um campo de data (mesmo visual do calendário da lateral) ----
  // espera o input dentro de .campo-data, com um botão .cd-btn ao lado
  function ligarCalPop(inp){
    const caixa = inp.parentElement, btn = caixa.querySelector(".cd-btn");
    let mes = null, pop = null;
    const fora = e => { if (!caixa.contains(e.target)) fechar(); };
    const tecla = e => { if (e.key === "Escape"){ e.stopPropagation(); e.preventDefault(); fechar(); } };
    function fechar(){
      pop?.remove(); pop = null; btn.classList.remove("on");
      document.removeEventListener("mousedown", fora, true); document.removeEventListener("keydown", tecla, true);
    }
    function desenhar(){
      const sel = inp.value, hoje = hojeISO(), ini1 = mes + "-01", p0 = inicioSemana(ini1);
      const nomeMes = new Date(ini1 + "T12:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
      const letras = ["D","S","T","Q","Q","S","S"], ordem = [...Array(7)].map((_, i) => (i + primeiroDia()) % 7);
      let html = `<div class="mc-topo"><button type="button" data-mc="-1" title="Mês anterior">‹</button><b>${nomeMes.replace(/^./, x => x.toUpperCase())}</b><button type="button" data-mc="1" title="Próximo mês">›</button></div>
        <div class="mc-grade">${ordem.map(i => `<div class="mc-sem">${letras[i]}</div>`).join("")}`;
      for (let k = 0; k < 42; k++){
        const d = somaDias(p0, k);
        if (k === 35 && d.slice(0, 7) !== mes) break;
        const passou = d < hoje;
        html += `<div class="mc-dia${d.slice(0,7) !== mes ? " fora" : ""}${passou ? " passou" : ""}${!passou && !temAtendimento(diaSemana(d)) ? " sem-at" : ""}${d === hoje ? " hoje" : ""}${d === sel ? " sel" : ""}"${passou ? "" : ` data-dia="${d}"`}><span>${+d.slice(8)}</span></div>`;
      }
      pop.innerHTML = html + "</div>";
    }
    btn.onclick = () => {
      if (pop) return fechar();
      mes = (inp.value || hojeISO()).slice(0, 7);
      pop = document.createElement("div"); pop.className = "cal-pop"; caixa.appendChild(pop);
      pop.onclick = e => {
        const nav = e.target.closest("[data-mc]");
        if (nav){ const d = new Date(mes + "-15T12:00"); d.setMonth(d.getMonth() + +nav.dataset.mc); mes = isoDe(d).slice(0, 7); return desenhar(); }
        const dia = e.target.closest("[data-dia]");
        if (dia){ inp.value = dia.dataset.dia; inp.dispatchEvent(new Event("input")); fechar(); }
      };
      btn.classList.add("on"); desenhar();
      document.addEventListener("mousedown", fora, true); document.addEventListener("keydown", tecla, true);
    };
  }

  // ---- paciente escolhido antes do horário (veio da ficha, dos planos, dos acompanhamentos...) ----
  let pacientePendente = null;
  function agendarPaciente(c){ pacientePendente = c; abrirAba("agenda"); }
  function mostrarPendente(){
    $("agPendente").classList.toggle("oculto", !pacientePendente);
    if (!pacientePendente) return;
    $("agPendente").innerHTML = `<span>Escolha um horário para <b>${esc(nomeCid(pacientePendente))}</b></span><button class="sec mini" id="agPendX">Cancelar</button>`;
    $("agPendX").onclick = () => { pacientePendente = null; mostrarPendente(); };
  }

  let agQuemOk = true;   // a tabela já tem "quem agendou" (modulo21)?
  let agendaDoDia = [], agAmanha = [], agCarregando = false, agDias = [], agCache = null;   // agendaDoDia = consultas da semana na tela
  async function carregarAgenda(soTrocarDia){   // soTrocarDia (celular): se a semana já está na tela, não lê o banco de novo
    const prof = $("profAgenda").value;
    $("profAgenda").classList.toggle("oculto", !usuario.agendaToda || $("profAgenda").options.length < 2);
    $("agLegenda").innerHTML = LEGENDA_AG.map(st => `<span class="${classeStatus(st)}"><i></i>${rotuloAg(st)}</span>`).join("");
    mostrarPendente();
    if (!prof){ $("gradeAgenda").innerHTML = '<div class="vazio" style="grid-column:1/-1">Nenhum profissional neste consultório.</div>'; return; }
    agCarregando = true;
    try {
      await configPronto;
      if (!$("diaAgenda").value) $("diaAgenda").value = hojeISO();
      desenharMiniCal();
      const ini = inicioSemana($("diaAgenda").value), fim = somaDias(ini, 6), hoje = hojeISO(), amanha = somaDias(hoje, 1);
      const lerSemana = () => sb.from("agendamentos").select("id, data, hora, duracao_min, tipo, status, observacao, profissional_id, cidadao_id, cidadaos(nome, nome_social, data_nascimento, telefone)"
          + (agQuemOk ? ", criado_por, criado_em" : "")).eq("unidade_id", unidade.id).eq("profissional_id", prof).gte("data", ini).lte("data", fim).order("hora");
      if (!(soTrocarDia === true && agCache && agCache.ini === ini && agCache.prof === prof)){
        let [ag, fi] = await Promise.all([
          lerSemana(),
          sb.from("fila_atendimento").select("id", { count: "exact", head: true }).eq("unidade_id", unidade.id).in("status", ["Aguardando", "Em atendimento"])
        ]);
        if (ag.error && agQuemOk && /criado_/.test(ag.error.message)){ agQuemOk = false; ag = await lerSemana(); }   // modulo21 ainda não rodado
        if (ag.error){ $("gradeAgenda").innerHTML = `<div class="vazio" style="grid-column:1/-1">Erro: ${esc(ag.error.message)}</div>`; return; }
        agendaDoDia = ag.data; agCache = { ini, prof };
        if ($("agEsperaN")) $("agEsperaN").textContent = fi.count || "";
      }

      // dias: a semana inteira, ou só os dias com atendimento (e os que têm consulta)
      agDias = [...Array(7)].map((_, i) => somaDias(ini, i))
        .filter(d => !aparUni.esconderDias || temAtendimento(diaSemana(d)) || agendaDoDia.some(a => a.data === d));
      if (!agDias.length) agDias = [...Array(7)].map((_, i) => somaDias(ini, i));
      // celular: a faixa mostra a semana, mas a lista de horários mostra só o dia escolhido
      const cel = ehCelular(), diaSel = $("diaAgenda").value;
      if (cel){
        const faixa = agDias.includes(diaSel) ? agDias : [...agDias, diaSel].sort();
        $("agFaixa").innerHTML = faixa.map(d => { const n = agendaDoDia.filter(a => a.data === d && a.status !== "Cancelado").length;
          return `<div class="ag-dia${d === diaSel ? " on" : ""}${d === hoje ? " hoje" : ""}" data-d="${d}"><small>${DIAS_CURTO[diaSemana(d)]}</small><b>${+d.slice(8)}</b><i>${n || ""}</i></div>`; }).join("");
        agDias = [diaSel];
      }
      const { mi, mf } = faixaAgenda();
      const linhas = []; for (let m = mi; m < mf; m += PASSO) linhas.push(hDe(m));
      // cada linha = 30 min; a consulta ocupa as linhas do tempo dela e deixa um "+" no canto para encaixe
      const nR = (mf - mi) / PASSO, linhaDe = m => Math.floor((m - mi) / PASSO);
      const blocosDia = {};
      agDias.forEach(d => {
        const lista = agendaDoDia.filter(a => a.data === d && a.status !== "Cancelado")
          .map(a => { const ini = minDe(horaHM(a.hora)), r0 = linhaDe(ini); return { a, r0, r1: Math.max(r0 + 1, Math.ceil((ini + (a.duracao_min || PASSO) - mi) / PASSO)) }; })
          .sort((x, y) => x.r0 - y.r0 || x.a.hora.localeCompare(y.a.hora));
        const blocos = [];
        lista.forEach(x => { const b = blocos[blocos.length - 1];
          if (b && x.r0 < b.r1){ b.r1 = Math.max(b.r1, x.r1); b.itens.push(x); } else blocos.push({ r0: x.r0, r1: x.r1, itens: [x] }); });
        blocos.forEach(b => {
          const ordem = [...b.itens].sort((x, y) => (x.a.criado_em || "").localeCompare(y.a.criado_em || "") || x.r0 - y.r0);
          const pista = [[], []];
          ordem.forEach(x => {
            const livre = p => !pista[p].some(y => x.r0 < y.r1 && y.r0 < x.r1);
            x.pista = livre(0) ? 0 : livre(1) ? 1 : 0;
            pista[x.pista].push(x);
          });
          b.duas = pista[1].length > 0;
          // já há 2 pessoas em alguma meia hora do bloco? então não mostra o "+"
          b.cheio = [...Array(b.r1 - b.r0)].some((_, k) => lotado(d, hDe(mi + (b.r0 + k) * PASSO), PASSO));
        });
        blocosDia[d] = blocos;
      });
      const durTxt = m => m % 60 === 0 ? `${m / 60}h` : m > 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`;
      const RELOGIO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';

      $("gradeAgenda").style.gridTemplateColumns = `56px repeat(${agDias.length},minmax(140px,1fr))`;
      let html = '<div class="cab" style="left:0;z-index:6;grid-row:1;grid-column:1"></div>' + agDias.map((d, c) => {
        const n = agendaDoDia.filter(a => a.data === d && a.status !== "Cancelado").length;
        return `<div class="cab ${d === hoje ? "hoje" : ""}" style="grid-row:1;grid-column:${c + 2}">${DIAS_CURTO[diaSemana(d)]} ${d.slice(8,10)}/${d.slice(5,7)}<span class="cont">${n || ""}</span></div>`;
      }).join("");
      for (let r = 0; r < nR; r++){ const h = hDe(mi + r * PASSO);
        html += `<div class="hr${h.endsWith(":00") ? "" : " meia"}" style="grid-row:${r + 2};grid-column:1">${h}</div>`; }
      agDias.forEach((d, c) => {
        const dow = diaSemana(d);
        for (let r = 0; r < nR; ){
          const h = hDe(mi + r * PASSO), base = `${h.endsWith(":00") ? "" : " meia"}${horarioAberto(dow, h) ? "" : " fechado"}${d === hoje ? " hoje" : ""}`;
          const b = blocosDia[d].find(x => x.r0 === r);
          if (b){
            const n = b.r1 - b.r0, alto = n >= 2;
            const k = b.duas ? 2 : 1;
            const cards = b.itens.map(x => { const a = x.a, ini = horaHM(a.hora), dur = a.duracao_min || PASSO, fim = hDe(minDe(ini) + dur);
              const linhasCard = x.r1 - x.r0, altoCard = linhasCard >= 2;
              const pos = `top:calc(${(x.r0 - b.r0) / n * 100}% + 2px);height:calc(${linhasCard / n * 100}% - 4px);left:calc(${(b.duas ? x.pista : 0) * 50}% + 2px);width:calc(${100 / k}% - 4px)`;
              const arrasta = !cel && !NAO_ARRASTA.includes(a.status) ? ' draggable="true"' : "";
              return `<div class="cag ${classeStatus(a.status)}${altoCard ? " longo" : ""}" data-id="${a.id}"${arrasta} style="position:absolute;${pos}"
                title="${esc(ini + " às " + fim + " · " + nomeCid(a.cidadaos) + " · " + a.tipo + " · " + rotuloAg(a.status))}">
                <span>${esc(nomeCid(a.cidadaos))}</span>${altoCard ? `<small>${ini}–${fim} · ${durTxt(dur)}</small>` : ""}</div>`; }).join("");
            html += `<div class="cel tem${base}" style="grid-row:${r + 2} / span ${n};grid-column:${c + 2}" data-d="${d}" data-h="${h}" data-n="${n}">
              <div style="position:relative;flex:1;min-width:0;align-self:stretch">${cards}</div>
              ${b.cheio ? "" : '<div class="cmais" title="Encaixar outro paciente"><i>+</i></div>'}</div>`;
            r = b.r1; continue;
          }
          html += `<div class="cel${base}" style="grid-row:${r + 2};grid-column:${c + 2}" data-d="${d}" data-h="${h}"><span class="chora">${RELOGIO}${h}</span></div>`;
          r++;
        }
      });
      $("gradeAgenda").innerHTML = html;
      $("gradeAgenda").onclick = ev => {
        const c = ev.target.closest(".cag"); if (c) return abrirAgendamento(c.dataset.id);
        const el = ev.target.closest(".cel"); if (!el) return;
        if (aparUni.bloquearForaExpediente && el.classList.contains("fechado") && !ev.target.closest(".cmais")) return;
        if (!el.classList.contains("tem") || ev.target.closest(".cmais")) novoAgendamento(el.dataset.h, el.dataset.d);
      };
      marcarBuscaAg();
      desenharSemanaDeitada();   // se a semana deitada estiver aberta, acompanha
      // ao abrir a agenda pela 1ª vez, começa sempre no topo (primeiro horário)
      if (!carregarAgenda._rolou){
        carregarAgenda._rolou = true;
        $("gradeAgenda").scrollTop = 0;
      }
    } finally { agCarregando = false; }
  }

  // faixa de horários: do 1º ao último horário dos turnos usados (e qualquer consulta fora deles)
  function faixaAgenda(){
    const e = escala(); let mi = 24*60, mf = 0;
    e.turnos.forEach((t, i) => { if (e.dias.some(d => d[i])){ mi = Math.min(mi, minDe(t.ini)); mf = Math.max(mf, minDe(t.fim)); } });
    if (mi >= mf){ mi = 8*60; mf = 18*60; }
    agendaDoDia.filter(a => a.status !== "Cancelado").forEach(a => { const m = minDe(horaHM(a.hora)); mi = Math.min(mi, m - m % PASSO);
      mf = Math.max(mf, m + (a.duracao_min || PASSO)); });
    mi -= mi % PASSO; if (mf % PASSO) mf += PASSO - mf % PASSO;
    return { mi, mf };
  }

  // ---- celular: a semana inteira "deitada" (paisagem) ----
  // Trava em paisagem quando o celular deixa (app instalado); senão a agenda é desenhada girada 90°.
  let agDeit = null;   // null = fechada · { tela, girar: desenhar girada se o celular estiver em pé, auto: aberta por girar o celular }
  // celular deitado (rotação automática): a Agenda mostra a semana inteira; voltando a ficar em pé, volta ao dia
  const MQ_DEIT = matchMedia("(orientation:landscape) and (max-height:500px)");
  document.body.classList.toggle("deitado", MQ_DEIT.matches);   // janelas e perguntas usam a altura da tela deitada
  MQ_DEIT.addEventListener("change", () => {
    document.body.classList.toggle("deitado", MQ_DEIT.matches);
    const naAgenda = !$("telaSistema").classList.contains("oculto") && !$("abaAgenda").classList.contains("oculto");
    if (MQ_DEIT.matches && naAgenda) abrirSemanaDeitada(true);
    else if (!MQ_DEIT.matches && agDeit && agDeit.auto) fecharSemanaDeitada();
  });
  const nomeCurto = c => { const p = String(nomeCid(c)).trim().split(/\s+/), seg = p.slice(1).find(x => !/^(d[aeo]s?|e)$/i.test(x));
    return seg ? p[0] + " " + seg : p[0]; };   // "Maria da Silva Souza" → "Maria Silva"

  async function abrirSemanaDeitada(auto = false){
    if (agDeit) return;
    agDeit = { tela: false, girar: false, auto };
    $("agDeitada").classList.remove("oculto"); document.body.classList.add("ag-deit-on");
    desenharSemanaDeitada();
    if (auto){ ajustarSemanaDeitada(); return; }   // o celular já está deitado: não trava a rotação (ficar em pé fecha a semana)
    // sem tela cheia do navegador (ela faz o Chrome mostrar o aviso "para sair da tela cheia…").
    // Tenta travar em paisagem (funciona no app instalado); se não der, a agenda é desenhada girada.
    let travou = false;
    try { if (screen.orientation && screen.orientation.lock){ await screen.orientation.lock("landscape"); travou = true; } } catch (e) {}
    if (!agDeit) return;
    agDeit.girar = !travou; ajustarSemanaDeitada();
  }
  function ajustarSemanaDeitada(){
    if (!agDeit) return;
    const el = $("agDeitada"), g = agDeit.girar && innerHeight > innerWidth;
    el.classList.toggle("girada", g);
    el.style.width = g ? innerHeight + "px" : ""; el.style.height = g ? innerWidth + "px" : "";
    // girada: janelas e perguntas também aparecem deitadas, sem sair da semana
    document.body.classList.toggle("ag-deit-gir", g);
    document.body.style.setProperty("--gw", innerHeight + "px"); document.body.style.setProperty("--gh", innerWidth + "px");
    // largura e altura da tela como o usuário vê (deitada), usadas pelo menu e pelas janelas
    document.body.style.setProperty("--aw", (g ? innerHeight : innerWidth) + "px"); document.body.style.setProperty("--ah", (g ? innerWidth : innerHeight) + "px");
  }
  function fecharSemanaDeitada(){
    if (!agDeit) return;
    const tela = agDeit.tela; agDeit = null;
    const el = $("agDeitada"); el.classList.add("oculto"); el.classList.remove("girada"); el.style.width = el.style.height = ""; el.innerHTML = "";
    document.body.classList.remove("ag-deit-on", "ag-deit-gir");
    ["--aw", "--ah", "--gw", "--gh"].forEach(v => document.body.style.removeProperty(v));   // janelas voltam ao tamanho real da tela
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) {}
    if (tela && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setTimeout(() => carregarAgenda(true), tela ? 400 : 0);   // volta a desenhar a agenda do celular (em pé)
  }
  addEventListener("resize", ajustarSemanaDeitada);
  document.addEventListener("fullscreenchange", () => { if (agDeit && agDeit.tela && !document.fullscreenElement) fecharSemanaDeitada(); });   // "voltar" do Android

  function desenharSemanaDeitada(){
    if (!agDeit) return;
    const ROW = 30, hoje = hojeISO(), ini = inicioSemana($("diaAgenda").value || hojeISO());
    const ativas = agendaDoDia.filter(a => a.status !== "Cancelado");
    // só os dias de expediente (e os que tiverem consulta marcada)
    let dias = [...Array(7)].map((_, i) => somaDias(ini, i)).filter(d => temAtendimento(diaSemana(d)) || ativas.some(a => a.data === d));
    if (!dias.length) dias = [...Array(7)].map((_, i) => somaDias(ini, i));
    const { mi, mf } = faixaAgenda(), nR = (mf - mi) / PASSO, dm = d => `${d.slice(8,10)}/${d.slice(5,7)}`;
    const SETA = p => `<svg viewBox="0 0 24 24"><path d="${p}"/></svg>`;

    const mb = $("menuBadge"), nLem = mb && mb.classList.contains("on") ? mb.textContent : "";
    let html = `<div class="agd-topo">
      <button type="button" class="agd-menu" data-menu aria-label="Abrir o menu">${SETA("M4 7h16M4 12h16M4 17h16")}<span class="badge${nLem ? " on" : ""}">${nLem}</span></button>
      <div class="ag-nav-sem"><button type="button" data-nav="-7" aria-label="Semana anterior">${SETA("M15 6l-6 6 6 6")}</button>
        <button type="button" class="ag-nav-hoje" data-nav="0">Hoje</button>
        <button type="button" data-nav="7" aria-label="Próxima semana">${SETA("M9 6l6 6-6 6")}</button></div>
      <b class="agd-per">${dm(ini)} a ${dm(somaDias(ini, 6))}</b>
      <button type="button" class="agd-x" data-fechar aria-label="Fechar a semana">${SETA("M6 6l12 12M18 6 6 18")}</button></div>
      <div class="agd-corpo"><div class="agd-grade" style="grid-template-columns:40px repeat(${dias.length},minmax(0,1fr))">
      <div class="agd-cab agd-canto"></div>`;
    html += dias.map(d => { const n = ativas.filter(a => a.data === d).length;
      return `<div class="agd-cab${d === hoje ? " hoje" : ""}">${DIAS_CURTO[diaSemana(d)]} <b>${+d.slice(8)}</b>${n ? `<i>${n}</i>` : ""}</div>`; }).join("");
    html += `<div class="agd-horas">${[...Array(nR)].map((_, r) => { const h = hDe(mi + r * PASSO); return `<div>${h.endsWith(":00") ? h : ""}</div>`; }).join("")}</div>`;
    dias.forEach(d => {
      const dow = diaSemana(d);
      let col = `<div class="agd-col${d === hoje ? " hoje" : ""}" style="height:${nR * ROW}px">`;
      for (let r = 0; r < nR; r++){ const h = hDe(mi + r * PASSO);
        col += `<div class="agd-slot${h.endsWith(":00") ? "" : " meia"}${horarioAberto(dow, h) ? "" : " fechado"}" data-d="${d}" data-h="${h}"></div>`; }
      // consultas que se sobrepõem dividem a largura da coluna
      const itens = ativas.filter(a => a.data === d).map(a => { const i = minDe(horaHM(a.hora)); return { a, i, f: i + (a.duracao_min || PASSO) }; })
        .sort((x, y) => x.i - y.i || x.a.hora.localeCompare(y.a.hora));
      let fimG = -1, grupo = null;
      const grupos = [];
      itens.forEach(x => { if (x.i >= fimG){ grupo = []; grupos.push(grupo); } grupo.push(x); fimG = Math.max(fimG, x.f); });
      grupos.forEach(g => { const pistas = [];
        g.forEach(x => { let p = pistas.findIndex(f => f <= x.i); if (p < 0){ p = pistas.length; pistas.push(0); } pistas[p] = x.f; x.p = p; });
        // sozinha no seu horário → largura inteira; dividindo o horário com outra → metade (ou a fração das pistas)
        g.forEach(x => { x.n = g.some(y => y !== x && y.i < x.f && x.i < y.f) ? pistas.length : 1; if (x.n === 1) x.p = 0; }); });
      itens.forEach(x => { const a = x.a;
        col += `<div class="agd-c ${classeStatus(a.status)}" data-id="${a.id}" style="top:${(x.i - mi) / PASSO * ROW + 1}px;height:${(x.f - x.i) / PASSO * ROW - 2}px;left:calc(${x.p / x.n * 100}% + 1px);width:calc(${100 / x.n}% - 2px)"
          title="${esc(horaHM(a.hora) + " · " + nomeCid(a.cidadaos))}"><span>${esc(nomeCurto(a.cidadaos))}</span></div>`; });
      html += col + "</div>";
    });
    const el = $("agDeitada"), corpo = el.querySelector(".agd-corpo"), rolou = corpo ? corpo.scrollTop : 0;
    el.innerHTML = html + "</div></div>";
    el.querySelector(".agd-corpo").scrollTop = rolou;
    el.onclick = ev => {
      if (ev.target.closest("[data-fechar]")) return fecharSemanaDeitada();
      if (ev.target.closest("[data-menu]")) return alternarMenu(true);
      const nav = ev.target.closest("[data-nav]");
      if (nav){ $("diaAgenda").value = +nav.dataset.nav ? somaDias(ini, +nav.dataset.nav) : hojeISO(); mcMes = null; return carregarAgenda(); }
      const c = ev.target.closest(".agd-c"), s = !c && ev.target.closest(".agd-slot");
      if (!c && !s) return;
      if (s && aparUni.bloquearForaExpediente && s.classList.contains("fechado")) return;
      if (c) abrirAgendamento(c.dataset.id); else novoAgendamento(s.dataset.h, s.dataset.d);
    };
  }

  // ---- computador: arrastar a consulta para outro horário/dia e soltar → pergunta se reagenda ----
  const NAO_ARRASTA = ["Atendido", "Em atendimento"];
  // horário onde soltou: na célula com consulta (várias linhas), conta a linha pela altura do mouse/dedo
  const horaDoAlvo = (el, y) => { const n = +el.dataset.n || 1, r = el.getBoundingClientRect();
    const k = Math.min(n - 1, Math.max(0, Math.floor((y - r.top) / (r.height / n)))); return hDe(minDe(el.dataset.h) + k * PASSO); };
  (() => { const g = $("gradeAgenda"); let arrastando = null, alvoEl = null;
    const limpaAlvo = () => { alvoEl?.classList.remove("solta-aqui"); alvoEl = null; };
    const podeSoltar = el => el && !(aparUni.bloquearForaExpediente && el.classList.contains("fechado"));
    // rolagem automática: ao levar a consulta perto da borda de cima/baixo, a agenda rola sozinha
    let rolaY = null, rolaLoop = 0, rolador = null;
    const achaRolador = () => { for (let p = g; p && p !== document.body; p = p.parentElement){
        const s = getComputedStyle(p).overflowY; if (/(auto|scroll)/.test(s) && p.scrollHeight > p.clientHeight) return p; }
      return document.scrollingElement; };
    const passoRola = () => { if (!arrastando){ rolaLoop = 0; return; }
      if (rolaY != null && rolador){ const r = rolador === document.scrollingElement ? { top: 0, bottom: innerHeight } : rolador.getBoundingClientRect();
        const top = Math.max(0, r.top), bot = Math.min(innerHeight, r.bottom), ZONA = 70;
        let v = 0; if (rolaY < top + ZONA) v = -Math.ceil((top + ZONA - rolaY) / ZONA * 18);
        else if (rolaY > bot - ZONA) v = Math.ceil((rolaY - (bot - ZONA)) / ZONA * 18);
        if (v) rolador.scrollTop += Math.max(-24, Math.min(24, v)); }
      rolaLoop = requestAnimationFrame(passoRola); };
    const marcaY = e => { if (arrastando) rolaY = e.clientY; };
    document.addEventListener("dragover", marcaY);
    const paraRola = () => { cancelAnimationFrame(rolaLoop); rolaLoop = 0; rolaY = null; };
    g.addEventListener("dragstart", e => { const c = e.target.closest?.(".cag[draggable]"); if (!c) return;
      arrastando = agendaDoDia.find(a => a.id === c.dataset.id); if (!arrastando) return e.preventDefault();
      e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.dataset.id);
      requestAnimationFrame(() => c.classList.add("arrastando"));
      rolador = achaRolador(); rolaY = null; if (!rolaLoop) rolaLoop = requestAnimationFrame(passoRola); });
    g.addEventListener("dragend", e => { e.target.closest?.(".cag")?.classList.remove("arrastando"); arrastando = null; limpaAlvo(); paraRola(); });
    g.addEventListener("dragover", e => { if (!arrastando) return; const el = e.target.closest(".cel");
      if (!podeSoltar(el)){ limpaAlvo(); return; }
      e.preventDefault(); e.dataTransfer.dropEffect = "move";
      if (el !== alvoEl){ limpaAlvo(); alvoEl = el; el.classList.add("solta-aqui"); } });
    g.addEventListener("dragleave", e => { if (alvoEl && !g.contains(e.relatedTarget)) limpaAlvo(); });
    g.addEventListener("drop", e => { const a = arrastando, el = e.target.closest(".cel"); limpaAlvo();
      if (!a || !podeSoltar(el)) return; e.preventDefault(); arrastando = null;
      reagendarArrastando(a, el.dataset.d, horaDoAlvo(el, e.clientY)); });
  })();
  async function reagendarArrastando(a, dia, hora){
    if (dia === a.data && hora === horaHM(a.hora)) return;
    const dur = a.duracao_min || PASSO, nome = nomeCid(a.cidadaos);
    if (lotado(dia, hora, dur, a.id)) return aviso("Esse horário já tem duas pessoas. Escolha outro horário.");
    const quando = (d, h) => `${DIAS_CURTO[diaSemana(d)]} ${dataBR(d)} às ${h}`;
    const ja = conflito(dia, hora, dur, a.id);
    const bloco = (rot, d, h, cls) => `<div class="rg-bloco ${cls}"><span class="rg-rot">${rot}</span>
      <b>${h}</b><small>${DIAS_CURTO[diaSemana(d)]} · ${dataBR(d)}</small></div>`;
    let html = `<div class="rg-topo"><div class="rg-ico"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
        <div><h4>Reagendar consulta?</h4><div class="rg-nome">${esc(nome)}</div></div></div>
      <div class="rg-troca">${bloco("De", a.data, horaHM(a.hora), "rg-de")}<span class="rg-seta"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>${bloco("Para", dia, hora, "rg-para")}</div>`;
    if (ja) html += `<div class="rg-nota rg-alerta"><b>Encaixe</b> ${esc(nomeCid(ja.cidadaos))} já está marcado(a) às ${horaHM(ja.hora)}. ${esc(nome)} entrará como 2º paciente neste horário.</div>`;
    if (a.status === "Confirmado") html += `<div class="rg-nota rg-info"><b>Atenção</b> A consulta volta para “Agendado” e precisará ser confirmada de novo.</div>`;
    if (!await confirmar("", { html, sim: "Reagendar", nao: "Cancelar", classe: "conf-reag" })) return;
    const { error } = await sb.from("agendamentos").update({ data: dia, hora, status: "Agendado" }).eq("id", a.id);
    if (error) return aviso("Erro ao reagendar: " + error.message);
    aviso(`${nome} reagendado(a) para ${quando(dia, hora)}.`);
    carregarAgenda();
  }

  // ---- celular: segurar o nome do paciente e arrastar para outro horário (agenda normal e semana deitada) ----
  // na agenda normal também dá para soltar num dia da faixa da semana (mantém o horário)
  let toqueArrastou = false;   // enquanto arrasta, o deslize não troca de dia
  (() => {
    let timer = 0, card = null, a = null, alvo = null, alvoD = "", alvoH = "", x0 = 0, y0 = 0, ux = 0, uy = 0, rolaLoop = 0, rolador = null, bloqClique = false;
    const cardDe = t => t.closest?.("#agDeitada .agd-c, #gradeAgenda .cag");
    const limpaAlvo = () => { if (alvo){ alvo.classList.remove("solta-aqui"); alvo.removeAttribute("data-solta"); } alvo = null; alvoD = alvoH = ""; };
    const acharAlvo = () => {
      for (const el of document.elementsFromPoint(ux, uy)){
        let d = "", h = "";
        if (el.matches(".agd-slot, #gradeAgenda .cel")){ d = el.dataset.d; h = el.classList.contains("agd-slot") ? el.dataset.h : horaDoAlvo(el, uy); }
        else if (el.matches("#agFaixa .ag-dia")){ d = el.dataset.d; h = horaHM(a.hora); }
        else continue;
        if (aparUni.bloquearForaExpediente && !horarioAberto(diaSemana(d), h)) return null;
        return { el, d, h };
      }
      return null; };
    const marca = () => { const t = acharAlvo();
      if (!t){ limpaAlvo(); return; }
      if (t.el !== alvo) limpaAlvo();
      alvo = t.el; alvoD = t.d; alvoH = t.h; alvo.classList.add("solta-aqui"); alvo.dataset.solta = t.h; };
    const achaRolador = () => { const dt = card.closest(".agd-corpo"); if (dt) return dt;
      for (let p = $("gradeAgenda"); p && p !== document.body; p = p.parentElement){
        if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p; }
      return document.scrollingElement; };
    // rolagem automática perto da borda de cima/baixo (na semana girada do iPhone, o "topo" fica à direita da tela)
    const passoRola = () => { if (!card){ rolaLoop = 0; return; }
      const doc = rolador === document.scrollingElement, r = doc ? { top: 0, bottom: innerHeight, left: 0, right: innerWidth } : rolador.getBoundingClientRect();
      const gir = !doc && rolador.closest(".ag-deitada.girada"), Z = 50;
      const pos = gir ? r.right - ux : uy - Math.max(0, r.top), tam = gir ? r.right - r.left : Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
      let v = 0; if (pos < Z) v = -Math.ceil((Z - pos) / Z * 14); else if (pos > tam - Z) v = Math.ceil((pos - (tam - Z)) / Z * 14);
      if (v){ const antes = rolador.scrollTop; rolador.scrollTop += v; if (rolador.scrollTop !== antes) marca(); }
      rolaLoop = requestAnimationFrame(passoRola); };
    const encerra = () => { clearTimeout(timer); timer = 0; if (!card) return;
      card.classList.remove("arrastando"); document.body.classList.remove("toque-arrasta");
      cancelAnimationFrame(rolaLoop); rolaLoop = 0; card = null; limpaAlvo();
      bloqClique = true; setTimeout(() => { bloqClique = false; toqueArrastou = false; }, 350); };
    [$("gradeAgenda"), $("agDeitada")].forEach(box => {
      box.addEventListener("touchstart", e => {
        if (e.touches.length !== 1){ encerra(); return; }
        if ($("telaSistema").classList.contains("menu-aberto")) return;   // menu aberto: a agenda não arrasta
        const c = cardDe(e.target); if (!c || (c.matches(".cag") && !ehCelular())) return;
        const ag = agendaDoDia.find(x => x.id === c.dataset.id); if (!ag || NAO_ARRASTA.includes(ag.status)) return;
        x0 = ux = e.touches[0].clientX; y0 = uy = e.touches[0].clientY; clearTimeout(timer);
        timer = setTimeout(() => { timer = 0; if ($("telaSistema").classList.contains("menu-aberto")) return;
          card = c; a = ag; toqueArrastou = true;
          c.classList.add("arrastando"); document.body.classList.add("toque-arrasta");
          try { navigator.vibrate && navigator.vibrate(25); } catch (er) {}
          rolador = achaRolador(); marca(); rolaLoop = requestAnimationFrame(passoRola); }, 450);
      }, { passive: true });
      box.addEventListener("touchmove", e => { const t = e.touches[0];
        if (timer){ if (Math.hypot(t.clientX - x0, t.clientY - y0) > 10){ clearTimeout(timer); timer = 0; } return; }
        if (!card) return;
        if (e.cancelable) e.preventDefault();
        ux = t.clientX; uy = t.clientY; marca(); }, { passive: false });
      box.addEventListener("touchend", () => { if (!card){ clearTimeout(timer); timer = 0; return; }
        const ag = a, d = alvoD, h = alvoH; encerra();
        if (!d) return;
        reagendarArrastando(ag, d, h); });
      box.addEventListener("touchcancel", encerra);
      box.addEventListener("contextmenu", e => { if (cardDe(e.target) && (card || timer)) e.preventDefault(); });
    });
    // depois de soltar, o toque não deve abrir a consulta
    document.addEventListener("click", e => { if (bloqClique){ bloqClique = false; e.stopPropagation(); e.preventDefault(); } }, true);
  })();

  // ---- celular: tocar no dia da faixa, deslizar para trocar de dia, voltar ao desktop redesenha ----
  $("agFaixa").addEventListener("click", e => { const c = e.target.closest(".ag-dia"); if (!c) return;
    $("diaAgenda").value = c.dataset.d; mcMes = null; carregarAgenda(true); });
  (() => { let x0 = 0, y0 = 0; const g = $("gradeAgenda");
    g.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    g.addEventListener("touchend", e => { if (!ehCelular() || toqueArrastou) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) mudarDia(dx < 0 ? 1 : -1); }, { passive: true }); })();
  // deslizar o dedo na faixa da semana: semana anterior / próxima
  (() => { let x0 = 0, y0 = 0; const f = $("agFaixa");
    f.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    f.addEventListener("touchend", e => { const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mudarDia(dx < 0 ? 7 : -7); }, { passive: true }); })();
  // deslizar o dedo para o lado fecha a gaveta do menu
  // (na semana girada, o "lado esquerdo" de quem olha fica no alto da tela: o deslize é para cima)
  // com o menu aberto, quem rola é a própria gaveta: o dedo não mexe a agenda atrás
  // (na semana girada, o "para cima e para baixo" de quem olha é o lado a lado da tela)
  (() => { let x0 = 0, y0 = 0, ux = 0, uy = 0, t0 = 0, vel = 0, embalo = 0; const l = document.querySelector(".lateral");
    const gir = () => document.body.classList.contains("ag-deit-gir");
    l.addEventListener("touchstart", e => { cancelAnimationFrame(embalo); vel = 0;
      x0 = ux = e.touches[0].clientX; y0 = uy = e.touches[0].clientY; t0 = performance.now(); }, { passive: true });
    l.addEventListener("touchmove", e => { if (!$("telaSistema").classList.contains("menu-aberto")) return;
      const t = e.touches[0], d = gir() ? t.clientX - ux : uy - t.clientY, agora = performance.now();
      if (e.cancelable) e.preventDefault();
      l.scrollTop += d; vel = d / Math.max(1, agora - t0); t0 = agora; ux = t.clientX; uy = t.clientY; }, { passive: false });
    l.addEventListener("touchend", e => { const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      const [d, o] = gir() ? [dy, dx] : [dx, dy];
      if (d < -60 && Math.abs(d) > Math.abs(o)){ alternarMenu(false); return; }   // deslizar para o lado fecha
      if (performance.now() - t0 > 80) return;   // soltou com o dedo parado: sem embalo
      let v = vel * 16; const passo = () => { if (Math.abs(v) < .5) return; l.scrollTop += v; v *= .94; embalo = requestAnimationFrame(passo); };
      embalo = requestAnimationFrame(passo); }, { passive: true }); })();
  matchMedia("(max-width:700px), (orientation:landscape) and (max-height:500px)").addEventListener("change", () => { if (!$("abaAgenda").classList.contains("oculto")) carregarAgenda(); });

  // ---- busca de paciente na agenda ----
  let timerBuscaAg;
  function marcarBuscaAg(){
    const t = $("buscaAg").value.trim().toLowerCase();
    $("gradeAgenda").querySelectorAll(".cag").forEach(c => {
      const a = agendaDoDia.find(x => x.id === c.dataset.id), bate = t && nomeCid(a?.cidadaos).toLowerCase().includes(t);
      c.classList.toggle("achado", !!bate); c.classList.toggle("apagado", !!t && !bate);
    });
  }
  $("buscaAg").addEventListener("input", () => {
    marcarBuscaAg(); clearTimeout(timerBuscaAg);
    timerBuscaAg = setTimeout(async () => {
      const termo = $("buscaAg").value.trim(), box = $("buscaAgRes");
      if (termo.length < 2){ box.classList.add("oculto"); return; }
      // busca geral: qualquer paciente ativo da unidade
      let cids = [];
      try { cids = await consultaCidadaos(termo, 10); } catch(e){ return; }
      if (termo !== $("buscaAg").value.trim()) return;
      // próxima consulta de cada paciente encontrado (se houver)
      const r = cids.length ? await sb.from("agendamentos").select("id, cidadao_id, data, hora, profissional_id")
        .eq("unidade_id", unidade.id).in("cidadao_id", cids.map(c => c.id)).gte("data", hojeISO()).neq("status", "Cancelado")
        .order("data").order("hora").limit(100) : { data: [] };
      if (termo !== $("buscaAg").value.trim()) return;
      const prox = {};
      (r.data || []).forEach(a => { if (!prox[a.cidadao_id]) prox[a.cidadao_id] = a; });
      box.innerHTML = cids.length ? cids.map(c => { const a = prox[c.id];
          return `<div data-pac="${c.id}"><b>${esc(nomeCid(c))}</b><small>${a
            ? `${DIAS_CURTO[diaSemana(a.data)]} ${dataBR(a.data).slice(0,5)} · ${horaHM(a.hora)} · <a href="#" data-agb="${a.id}" data-d="${a.data}" data-p="${a.profissional_id}" style="color:inherit;text-decoration:underline">ver na agenda</a>`
            : "sem consulta marcada"}</small></div>`; }).join("")
        : `<div style="cursor:default;color:var(--suave)">Nenhum paciente encontrado.</div>`;
      box.classList.remove("oculto");
      const limpar = () => { box.classList.add("oculto"); $("buscaAg").value = ""; marcarBuscaAg(); };
      box.querySelectorAll("[data-pac]").forEach(el => el.onclick = () => {
        limpar(); irProntuario(el.dataset.pac, { aba: "agenda", rotulo: "Agenda", depois: carregarAgenda });
      });
      box.querySelectorAll("[data-agb]").forEach(el => el.onclick = ev => {
        ev.preventDefault(); ev.stopPropagation(); limpar();
        irAgenda(el.dataset.p, el.dataset.d, el.dataset.agb);
      });
    }, 300);
  });
  document.addEventListener("click", e => { if (!e.target.closest(".ag-busca")) $("buscaAgRes")?.classList.add("oculto"); });

  // ---- horário digitado (de 30 em 30 minutos) ----
  const horaValida = v => { const m = String(v || "").trim().match(/^([01]?\d|2[0-3]):?([0-5]\d)$/);
    return m ? m[1].padStart(2, "0") + ":" + m[2] : ""; };
  function ligarHora30(el){
    el.addEventListener("input", () => { const d = el.value.replace(/\D/g, "").slice(0, 4);
      el.value = d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d; });
    el.addEventListener("blur", () => { const h = horaValida(el.value); if (h) el.value = h; });
  }
  // devolve o erro do horário (ou "" se está certo)
  function erroHora30(v, aceitar){
    const h = horaValida(v);
    if (!h) return "Digite o horário, por exemplo 10:30.";
    if (h !== aceitar && !["00", "30"].includes(h.slice(3))) return "Os horários são de 30 em 30 minutos (ex.: 10:00 ou 10:30). Para encaixar, use o + na agenda.";
    return "";
  }

  // ---- marcar consulta ----
  const DURACOES = [[30, "30 min"], [60, "1 hora"], [90, "1h30"], [120, "2 horas"]];
  const opcoesDur = atual => (DURACOES.some(([v]) => v === atual) ? DURACOES : [...DURACOES, [atual, atual + " min"]].sort((x, y) => x[0] - y[0])).map(([v, t]) => `<option value="${v}" ${v === atual ? "selected" : ""}>${t}</option>`).join("");
  // consultas do dia (do profissional da agenda): da semana na tela ou, se for outra semana, lidas do banco
  let agOutrosDias = {};
  const naSemanaDaTela = dia => agCache && agCache.prof === $("profAgenda").value && dia >= agCache.ini && dia <= somaDias(agCache.ini, 6);
  const consultasDe = dia => naSemanaDaTela(dia) ? agendaDoDia.filter(a => a.data === dia) : (agOutrosDias[$("profAgenda").value + dia] || []);
  async function garantirDia(dia){
    const prof = $("profAgenda").value, k = prof + dia;
    if (!dia || naSemanaDaTela(dia) || agOutrosDias[k]) return;
    const { data } = await sb.from("agendamentos").select("id, data, hora, duracao_min, status, cidadaos(nome, nome_social)")
      .eq("unidade_id", unidade.id).eq("profissional_id", prof).eq("data", dia);
    agOutrosDias[k] = data || [];
  }
  // já tem alguém nesse horário (mesmo profissional)?
  function conflito(dia, hora, dur, ignorar){
    const i0 = minDe(hora), i1 = i0 + dur;
    return consultasDe(dia).find(a => a.id !== ignorar && a.status !== "Cancelado"
      && minDe(horaHM(a.hora)) < i1 && i0 < minDe(horaHM(a.hora)) + (a.duracao_min || PASSO));
  }
    // já há 2 consultas em algum momento do novo horário? (máximo de 2 por bloco)
  function lotado(dia, hora, dur, ignorar){
    const i0 = minDe(hora), i1 = i0 + dur;
    const ativos = consultasDe(dia).filter(a => a.id !== ignorar && a.status !== "Cancelado");
    for (let t = i0; t < i1; t += 15){
      if (ativos.filter(a => minDe(horaHM(a.hora)) <= t && t < minDe(horaHM(a.hora)) + (a.duracao_min || PASSO)).length >= 2) return true;
    }
    return false;
  }
  // horários do dia para clicar (sem digitar): livre, com 1 pessoa, cheio, indisponível
  function htmlHorarios(dia, dur, ignorar, escolhido){
    if (!dia) return '<div class="nada">Escolha o dia para ver os horários.</div>';
    const e = escala(); let mi = 24*60, mf = 0;
    e.turnos.forEach((t, i) => { if (e.dias.some(d => d[i])){ mi = Math.min(mi, minDe(t.ini)); mf = Math.max(mf, minDe(t.fim)); } });
    if (mi >= mf){ mi = 8*60; mf = 18*60; }
    const dow = diaSemana(dia), agora = hojeISO() + "T" + new Date().toTimeString().slice(0, 5);
    let botoes = "";
    for (let m = mi; m < mf; m += PASSO){
      const h = hDe(m);
      let st = "livre";
      if (!horarioAberto(dow, h) || dia + "T" + h < agora) st = "fechado";
      else if (lotado(dia, h, dur, ignorar)) st = "cheio";
      else if (conflito(dia, h, dur, ignorar)) st = "uma";
      botoes += `<button type="button" class="hb ${st}${h === escolhido ? " sel" : ""}" data-h="${h}"${st === "livre" || st === "uma" ? "" : " disabled"}>${h}</button>`;
    }
    return `<div class="hgrid">${botoes}</div>
      <div class="hleg"><span class="hl livre"><i></i>Livre</span><span class="hl uma"><i></i>Com 1 pessoa</span><span class="hl cheio"><i></i>Cheio</span><span class="hl fechado"><i></i>Indisponível</span></div>`;
  }
    function novoAgendamento(hora, dia){
    const prof = colegas.find(c => c.id === $("profAgenda").value);
    dia = dia || $("diaAgenda").value || hojeISO();
    abrirModal(`<h3>Nova consulta</h3>
      <div class="sub">${esc(prof?.nome)}</div>
      ${htmlEscolherCidadao()}
      <div class="grade">
        <div><label>Dia</label><input id="agData" type="date" value="${dia}"></div>
        <div><label>Horário</label><input id="agHora" class="hora30" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" value="${hora || ""}"></div>
      </div>
      <div class="grade">
        <div><label>Duração</label><select id="agDur">${opcoesDur(30)}</select></div>
        <div><label>Tipo</label><select id="agTipo">${TIPOS.map(t => `<option>${t}</option>`).join("")}</select></div>
      </div>
      <label>Observação</label><input id="agObs">
      <div id="agAviso" class="nada" style="margin-top:8px"></div>
      <label style="margin-top:10px">Horários do dia</label>
      <div id="agPainel" class="hpainel"></div>
      <div id="agMsg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button>
        <button id="agSalvar">Marcar</button></div>`);
    ligarEscolherCidadao(pacientePendente);
    ligarHora30($("agHora"));
    agOutrosDias = {};
    const pintaHoras = () => { $("agPainel").innerHTML = htmlHorarios($("agData").value, +$("agDur").value, null, horaValida($("agHora").value)); };
    $("agPainel").onclick = ev => { const b = ev.target.closest(".hb"); if (!b || b.disabled) return; $("agHora").value = b.dataset.h; $("agHora").dispatchEvent(new Event("input")); };
    const avisar = () => { const d = $("agData").value, h = horaValida($("agHora").value), av = [];
      if (d && h){
        if (d + "T" + h < hojeISO() + "T" + new Date().toTimeString().slice(0, 5)) av.push("Esse horário já passou.");
        else if (!horarioAberto(diaSemana(d), h)) av.push("Fora do horário de atendimento da escala.");
        if (lotado(d, h, +$("agDur").value)) av.push("Horário cheio: já há duas pessoas.");
        else { const ja = conflito(d, h, +$("agDur").value);
          if (ja) av.push(`Encaixe: ${nomeCid(ja.cidadaos)} já está às ${horaHM(ja.hora)}. O novo paciente entra como 2º.`); }
      }
      $("agAviso").innerHTML = av.map(t => `<span style="color:#B45309">⚠ ${esc(t)}</span>`).join("<br>"); };
    const atualizarHoras = async () => { await garantirDia($("agData").value); avisar(); pintaHoras(); };
    ["agData", "agHora", "agDur"].forEach(id => $(id).addEventListener("input", atualizarHoras)); atualizarHoras();
    $("agSalvar").onclick = async () => {
      const erro = t => { $("agMsg").className = "msg erro"; $("agMsg").textContent = t; };
      if (!cidadaoEscolhido) return erro("Escolha o paciente.");
      if (!$("agData").value) return erro("Informe o dia.");
      const eH = erroHora30($("agHora").value); if (eH) return erro(eH);
      $("agHora").value = horaValida($("agHora").value);
      if (lotado($("agData").value, $("agHora").value, +$("agDur").value)) return erro("Esse horário já tem duas pessoas. Escolha outro horário.");
      const ja = conflito($("agData").value, $("agHora").value, +$("agDur").value);
      if (ja && !await confirmar(`${nomeCid(ja.cidadaos)} já está marcado(a) às ${horaHM(ja.hora)}.\n\n${nomeCid(cidadaoEscolhido)} vai entrar como 2º paciente neste horário (encaixe). Confirmar?`)) return;
      $("agSalvar").disabled = true;
      const { error } = await sb.from("agendamentos").insert({
        unidade_id: unidade.id, profissional_id: $("profAgenda").value, cidadao_id: cidadaoEscolhido.id,
        data: $("agData").value, hora: $("agHora").value, duracao_min: +$("agDur").value,
        tipo: $("agTipo").value, observacao: $("agObs").value.trim() || null, status: "Agendado" });
      if (error){ $("agSalvar").disabled = false; return erro("Erro: " + error.message); }
      $("diaAgenda").value = $("agData").value; pacientePendente = null;
      fecharModal(); carregarAgenda();
    };
  }

  // ---- clicar numa consulta ----
  const FILA_CAMPOS = "id, status, origem, servico, chegada, observacao, agendamento_id, profissional_id, cidadao_id, risco, cidadaos(nome, nome_social, data_nascimento)";
  let voltarAtend = "agenda";   // para onde o atendimento volta ao sair

  const ST_AG = [["Agendado", "Agendado"], ["Avisado", "Avisado"], ["Confirmado", "Confirmado"], ["Cidadão presente", "Chegou"], ["Em atendimento", "Em atendimento"],
    ["Atendido", "Atendido"], ["Faltou", "Faltou"], ["Cancelado", "Desmarcado"]];
  const SVG = (d, extra = "") => `<svg viewBox="0 0 24 24" ${extra}>${d}</svg>`;
  const IC_AG = {
    pessoa: SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5a6.5 6.5 0 0 1 11 0"/>'),
    nota: SVG('<path d="M20 14a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/><path d="M12 7v6M9 10h6"/>'),
    copiar: SVG('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
    doc: SVG('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    cal: SVG('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    zap: SVG('<path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.89 2.4 1.01 2.56c.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28z"/>'),
    editar: SVG('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'),
    lixo: SVG('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>', 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"')
  };
  const primeiroNome = n => { const p = String(n || "").trim().split(/\s+/)[0] || ""; return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); };

  // mensagem de WhatsApp da consulta (nome, dia, hora, profissional e endereço)
  function msgConsulta(a){
    const hoje = hojeISO(), rel = a.data === hoje ? " (hoje)" : a.data === somaDias(hoje, 1) ? " (amanhã)" : "";
    const prof = colegas.find(c => c.id === a.profissional_id)?.nome, end = String(aparUni.endereco || "").trim();
    const l = [`Olá, ${primeiroNome(nomeCid(a.cidadaos))}! Tudo bem?`, "",
      `Passando para lembrar da sua consulta em *${unidade.nome}*:`, "",
      `📅 ${DIAS_NOME[diaSemana(a.data)]}, ${dataBR(a.data).slice(0, 5)}${rel}`, `⏰ ${horaHM(a.hora)}`];
    if (prof) l.push(`🦷 Com ${prof}`);
    if (end) l.push(`📍 ${end}`);
    l.push("", a.status === "Confirmado" ? "Até lá! Se precisar remarcar, é só responder esta mensagem."
      : "Você confirma sua presença? Responda *SIM* ou *NÃO*.");
    return l.join("\n");
  }
  // abre o WhatsApp com a mensagem pronta; sem telefone, copia a mensagem
  async function zapConsulta(a){
    const msg = msgConsulta(a); let d = soDigitos(a.cidadaos?.telefone);
    if (d.length >= 10){ if (d.length <= 11) d = "55" + d; window.open(`https://wa.me/${d}?text=${encodeURIComponent(msg)}`, "_blank"); return; }
    aviso(await copiarTexto(msg) ? "Telefone não encontrado no cadastro. A mensagem foi copiada: é só colar no WhatsApp."
      : "Telefone não encontrado no cadastro.");
  }

  function abrirAgendamento(id){
    const a = agendaDoDia.find(x => x.id === id);
    if (!a) return;
    const ehHoje = a.data === hojeISO(), ini = horaHM(a.hora), fim = hDe(minDe(ini) + (a.duracao_min || PASSO));
    const dt = new Date(a.data + "T12:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "long" })
      .replace(".", "").replace(/^./, x => x.toUpperCase()).replace(/ de (\w)/, (m, l) => " de " + l.toUpperCase());
    const tel = String(a.cidadaos?.telefone || "").trim(), nome = nomeCid(a.cidadaos);
    const prof = colegas.find(c => c.id === a.profissional_id)?.nome;
    const podeAtender = ehHoje && pode("prontuario") && ["Agendado", "Avisado", "Confirmado", "Cidadão presente", "Em atendimento"].includes(a.status);
    let quem = "";
    if (a.criado_em){
      const d = new Date(a.criado_em), qn = a.criado_por === usuario.id ? usuario.nome : colegas.find(c => c.id === a.criado_por)?.nome;
      quem = `Agendado${qn ? ` por <b>${esc(qn)}</b>` : ""} em ${d.toLocaleDateString("pt-BR")} às ${d.toTimeString().slice(0, 5)}`;
    }
    const stAtual = ST_AG.find(x => x[0] === a.status) || [a.status, rotuloAg(a.status)];
    abrirModal(`<div class="agm-cab">
        <div class="agm-av">${esc(iniciais(nome))}</div>
        <div class="agm-id"><h3 class="agm-nome" title="${esc(nome)}">${esc(nome)}</h3>
          ${tel ? `<button class="agm-tel" id="agmTel" title="Copiar telefone">${esc(fmtTel(tel))}${IC_AG.copiar}</button>` : `<span class="agm-semtel">Sem telefone</span>`}</div>
        <button class="agm-x" onclick="fecharModal()" title="Fechar">${SVG('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
      ${podeAba("cidadaos") ? `<div class="agm-lin agm-clica" id="agFicha"><span class="agm-ico">${IC_AG.pessoa}</span><b class="agm-pront">Prontuário</b></div>` : ""}
      <div class="agm-obs${a.observacao ? "" : " vazia"}" id="agmObs" title="Clique para editar"><span class="agm-ico">${IC_AG.nota}</span>
        <div class="agm-obs-txt">${a.observacao ? `<b>Observações:</b> ${esc(a.observacao)}` : "Nada anotado"}</div></div>
      ${podeAtender ? `<button class="verde agm-atender" id="agAtender">${a.status === "Em atendimento" ? "Abrir atendimento" : "Atender"}</button>` : ""}
      <div class="agm-lin agm-quando"><span class="agm-ico">${IC_AG.cal}</span>
        <div class="agm-q-txt"><b>${esc(dt)} | ${ini} – ${fim}</b>${prof || a.tipo ? `<small>${esc([prof, a.tipo].filter(Boolean).join(" · "))}</small>` : ""}</div>
        <div class="agm-ic">
          <button class="zap" id="agmZap" title="${tel ? "Confirmar pelo WhatsApp" : "Copiar mensagem (sem telefone cadastrado)"}">${IC_AG.zap}</button>
          <button id="agRemarcar" title="Editar ou remarcar">${IC_AG.editar}</button>
          <button class="del" id="btnExcluirAg" title="Excluir">${IC_AG.lixo}</button></div></div>
      <div class="agm-rod"><span>${quem}</span>
        <div class="agm-st">
          <button class="agm-stbtn ${classeStatus(stAtual[0])}" id="agmSt"><i></i>${esc(stAtual[1])}${SVG('<path d="M6 9l6 6 6-6"/>')}</button>
          <div class="agm-stlista oculto" id="agmStLista">${ST_AG.map(([st, r]) =>
            `<button class="${classeStatus(st)}${st === a.status ? " on" : ""}" data-st="${esc(st)}"><i></i>${r}</button>`).join("")}</div></div></div>`);
    $("modal").classList.add("agm"); $("fundoModal").classList.add("centro-v");

    $("agmSt").onclick = e => { e.stopPropagation(); $("agmStLista").classList.toggle("oculto"); };
    $("modal").onclick = e => { if (!e.target.closest(".agm-st")) $("agmStLista")?.classList.add("oculto"); };
    $("modal").querySelectorAll("[data-st]").forEach(b => b.onclick = async () => {
      const s = b.dataset.st;
      $("agmStLista").classList.add("oculto");
      if (s === a.status) return;
      if (s === "Em atendimento" && ehHoje) return atenderAgendamento(a);
      if (s === "Cancelado" && !await confirmar("Desmarcar esta consulta? O horário fica livre na agenda.")) return;
      $("agmSt").disabled = true;
      try {
        if (s === "Cidadão presente" && ehHoje){   // chegou: entra na sala de espera (uma vez só)
          const { data: ja, error: e1 } = await sb.from("fila_atendimento").select("id").eq("agendamento_id", a.id).in("status", ["Aguardando", "Em atendimento"]).limit(1);
          if (e1) throw e1;
          if (!ja?.length){
            const { error } = await sb.from("fila_atendimento").insert({ unidade_id: unidade.id, cidadao_id: a.cidadao_id, agendamento_id: a.id,
              profissional_id: $("profAgenda").value, origem: "Agendado", servico: "Odontologia" });
            if (error) throw error;
          }
        } else if (a.status === "Cidadão presente" && !["Em atendimento", "Atendido"].includes(s)){
          await sb.from("fila_atendimento").delete().eq("agendamento_id", a.id).eq("status", "Aguardando");   // marcou "Chegou" sem querer
        }
        const { error } = await sb.from("agendamentos").update({ status: s }).eq("id", id);
        if (error) throw error;
      } catch(e){ $("agmSt").disabled = false; return alert("Erro: " + e.message); }
      fecharModal(); carregarAgenda();
    });
    // observação: clica e já edita ali mesmo
    $("agmObs").onclick = () => {
      if ($("agmObsTa")) return;
      $("agmObs").classList.remove("vazia");
      $("agmObs").querySelector(".agm-obs-txt").innerHTML = `<textarea id="agmObsTa" rows="2" maxlength="500" placeholder="Escreva uma observação">${esc(a.observacao || "")}</textarea>
        <div class="agm-obs-bt"><button class="sec mini" id="agmObsNao">Cancelar</button><button class="mini" id="agmObsOk">Salvar</button></div>`;
      const ta = $("agmObsTa"); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      $("agmObsNao").onclick = e => { e.stopPropagation(); abrirAgendamento(id); };
      $("agmObsOk").onclick = async e => {
        e.stopPropagation(); $("agmObsOk").disabled = true;
        const obs = ta.value.trim() || null;
        const { error } = await sb.from("agendamentos").update({ observacao: obs }).eq("id", id);
        if (error){ $("agmObsOk").disabled = false; return alert("Erro: " + error.message); }
        a.observacao = obs; abrirAgendamento(id); carregarAgenda();
      };
    };
    if ($("agmTel")) $("agmTel").onclick = async () => aviso(await copiarTexto(soDigitos(tel)) ? "Telefone copiado." : "Não consegui copiar o telefone.");
    if ($("agAtender")) $("agAtender").onclick = () => atenderAgendamento(a);
    if ($("agFicha")) $("agFicha").onclick = () => { fecharModal(); irProntuario(a.cidadao_id, { aba: "agenda", rotulo: "Agenda", depois: carregarAgenda }); };
    $("agmZap").onclick = async () => {
      await zapConsulta(a);
      if (a.status === "Agendado"){   // mandou a mensagem: passa para "Avisado"
        const { error } = await sb.from("agendamentos").update({ status: "Avisado" }).eq("id", id);
        if (!error){ fecharModal(); carregarAgenda(); }
      }
    };
    $("agRemarcar").onclick = () => remarcar(a);
    $("btnExcluirAg").onclick = async () => {
      if (!await confirmar("Excluir esta consulta da agenda?")) return;
      const { error } = await sb.from("agendamentos").delete().eq("id", id);
      if (error){ alert("Erro: " + error.message); return; }
      fecharModal(); carregarAgenda();
    };
  }

  // Atender direto da agenda: coloca na sala de espera (se ainda não estiver) e já abre o atendimento
  async function atenderAgendamento(a){
    const b = $("agAtender") || {}; b.disabled = true;
    const falha = e => { b.disabled = false; alert("Erro: " + e.message); };
    let { data: f, error } = await sb.from("fila_atendimento").select(FILA_CAMPOS)
      .eq("agendamento_id", a.id).in("status", ["Aguardando", "Em atendimento"]).limit(1).maybeSingle();
    if (error) return falha(error);
    if (!f){
      const r = await sb.from("fila_atendimento").insert({ unidade_id: unidade.id, cidadao_id: a.cidadao_id, agendamento_id: a.id,
        profissional_id: $("profAgenda").value, origem: "Agendado", servico: "Odontologia" }).select(FILA_CAMPOS).single();
      if (r.error) return falha(r.error);
      f = r.data;
    }
    if (f.status !== "Em atendimento"){
      const mud = { status: "Em atendimento", inicio: new Date().toISOString(), profissional_id: f.profissional_id ?? usuario.id };
      const r = await sb.from("fila_atendimento").update(mud).eq("id", f.id);
      if (r.error) return falha(r.error);
      Object.assign(f, mud);
    }
    await sb.from("agendamentos").update({ status: "Em atendimento" }).eq("id", a.id);
    f.cidadaos ||= a.cidadaos;
    voltarAtend = "agenda";
    fecharModal(); abrirAtendimento(f);
  }

  // editar / remarcar: dia, horário, duração, tipo e observação
  function remarcar(a){
    const tipos = TIPOS.includes(a.tipo) || !a.tipo ? TIPOS : [a.tipo, ...TIPOS];
    abrirModal(`<h3>Editar consulta</h3><div class="sub">${esc(nomeCid(a.cidadaos))} · ${dataBR(a.data)} às ${horaHM(a.hora)}</div>
      <div class="grade">
        <div><label>Dia</label><div class="campo-data"><input id="rmData" type="date" value="${a.data}"><button type="button" class="cd-btn" title="Abrir calendário">${IC_AG.cal}</button></div></div>
        <div><label>Horário</label><input id="rmHora" class="hora30" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" value="${horaHM(a.hora)}"></div>
      </div>
      <div class="grade">
        <div><label>Duração</label><select id="rmDur">${opcoesDur(a.duracao_min || 30)}</select></div>
        <div><label>Tipo</label><select id="rmTipo">${tipos.map(t => `<option ${t === a.tipo ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
      </div>
      <label>Observação</label><input id="rmObs" value="${esc(a.observacao || "")}">
      <label style="margin-top:10px">Horários do dia</label>
      <div id="rmPainel" class="hpainel"></div>
      <div id="rmMsg" class="msg"></div>
      <div class="acoes"><button class="sec" id="rmVolta">Voltar</button><button id="rmOk">Salvar</button></div>`);
    $("modal").style.maxWidth = "520px"; $("modal").classList.add("rm"); $("fundoModal").classList.add("centro-v");
    $("rmVolta").onclick = () => abrirAgendamento(a.id);
    ligarHora30($("rmHora")); ligarCalPop($("rmData"));
    agOutrosDias = {};
    const pintaRm = async () => { await garantirDia($("rmData").value); $("rmPainel").innerHTML = htmlHorarios($("rmData").value, +$("rmDur").value, a.id, horaValida($("rmHora").value)); };
    ["rmData", "rmHora", "rmDur"].forEach(id => $(id).addEventListener("input", pintaRm)); pintaRm();
    $("rmPainel").onclick = ev => { const b = ev.target.closest(".hb"); if (!b || b.disabled) return; $("rmHora").value = b.dataset.h; pintaRm(); };
    $("rmOk").onclick = async () => {
      const eH = !$("rmData").value ? "Informe o dia." : erroHora30($("rmHora").value, horaHM(a.hora));
      if (eH){ $("rmMsg").className = "msg erro"; $("rmMsg").textContent = eH; return; }
      $("rmHora").value = horaValida($("rmHora").value);
      const mudouHora = $("rmData").value !== a.data || $("rmHora").value !== horaHM(a.hora);
      if (lotado($("rmData").value, $("rmHora").value, +$("rmDur").value, a.id)){ $("rmMsg").className = "msg erro"; $("rmMsg").textContent = "Esse horário já tem duas pessoas. Escolha outro horário."; return; }
      const ja = conflito($("rmData").value, $("rmHora").value, +$("rmDur").value, a.id);
      if (ja && !await confirmar(`${nomeCid(ja.cidadaos)} já está marcado(a) às ${horaHM(ja.hora)}.\n\n${nomeCid(a.cidadaos)} vai entrar como 2º paciente neste horário (encaixe). Confirmar?`)) return;
      $("rmOk").disabled = true;
      const mud = { data: $("rmData").value, hora: $("rmHora").value, duracao_min: +$("rmDur").value,
        tipo: $("rmTipo").value, observacao: $("rmObs").value.trim() || null };
      if (mudouHora) mud.status = "Agendado";   // mudou o dia/horário: precisa confirmar de novo
      const { error } = await sb.from("agendamentos").update(mud).eq("id", a.id);
      if (error){ $("rmOk").disabled = false; $("rmMsg").className = "msg erro"; $("rmMsg").textContent = "Erro: " + error.message; return; }
      $("diaAgenda").value = $("rmData").value;
      fecharModal(); carregarAgenda();
    };
  }

  // ---- exportar (planilha) e imprimir a semana ----
  const linhasSemana = () => [...agendaDoDia].filter(a => a.status !== "Cancelado")
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  const profAgendaNome = () => colegas.find(c => c.id === $("profAgenda").value)?.nome || "";
  // ================= IMPORTAR AGENDA (PDF) =================
  let impLinhas = [], impCids = [], impPasteOn = false;
  const impNorm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

  // data aceita 2026-12-03, 03/12/2026, 03/12/26 ou 03/12 (ano atual)
  function impDataIso(txt){
    const t = String(txt ?? "").trim(); let y, mo, d, m;
    if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/))){ y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/))){
      d = +m[1]; mo = +m[2]; y = m[3] ? +m[3] : +hojeISO().slice(0, 4); if (y < 100) y += 2000;
    } else return "";
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "";
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  // horário aceita 8:30, 08h30 ou 0830
  function impHora(txt){
    const m = String(txt ?? "").trim().match(/^([01]?\d|2[0-3])\s*[:h]?\s*([0-5]\d)$/i);
    return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
  }

  const IMP_DATA = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/;
  const IMP_HORA = /\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/;
  const IMP_TEL = /\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/;
  const IMP_PROC = /consulta|retorno|urg[eê]ncia|procedimento|avalia[cç][aã]o|limpeza|restaura|canal|extra[cç][aã]o|pr[oó]tese|cirurgia/i;

  // cada linha com data ou horário vira uma consulta: data, hora, paciente, telefone, procedimento e observação
  function impParseTexto(texto){
    const linhas = [];
    for (const bruta of String(texto ?? "").split(/\r?\n/)){
      let resto = bruta.trim();
      const d = resto.match(IMP_DATA), h = resto.match(IMP_HORA), t = resto.match(IMP_TEL);
      if (!h) continue;   // sem horário: cabeçalho, título ou texto solto
      if (d) resto = resto.replace(d[0], " ");
      if (h) resto = resto.replace(h[0], " ");
      if (t) resto = resto.replace(t[0], " ");
      const partes = resto.split(/\s{2,}|\s[-–|•;]\s|\|/).map(s => s.replace(/\s+/g, " ").replace(/^[-–|•;:\s]+|[-–|•;:\s]+$/g, "")).filter(Boolean);
      const iN = partes.findIndex(s => /[A-Za-zÀ-ÿ]{2,}/.test(s));
      const nome = iN >= 0 ? partes.splice(iN, 1)[0] : "";
      const iP = partes.findIndex(s => IMP_PROC.test(s));
      const proc = iP >= 0 ? partes.splice(iP, 1)[0] : "";
      linhas.push({ data: d ? impDataIso(d[0]) : "", hora: h ? impHora(h[1] + ":" + h[2]) : "", nome,
        tel: t ? t[0].trim() : "", proc, obs: partes.join(" · ") });
    }
    return linhas.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  }

  // confere o paciente na lista já carregada (sem nova leitura do banco)
  function impCadastro(r){
    const k = impNorm(r.nome);
    if (!k) return { st: "rev", txt: "Sem nome", id: null };
    const achou = impCids.find(c => impNorm(c.nome) === k || (c.nome_social && impNorm(c.nome_social) === k));
    return achou ? { st: "ok", txt: "Encontrado", id: achou.id } : { st: "novo", txt: "Novo cadastro", id: null };
  }

  // procedimento vira um dos tipos da agenda; se não bater, vai para a observação
  const impTipo = proc => { const p = impNorm(proc); return [...TIPOS].sort((a, b) => b.length - a.length).find(t => p && p.includes(impNorm(t))) || "Consulta"; };

  // lê o texto do PDF mantendo as linhas e as colunas (espaço duplo = mudança de coluna)
  async function impTextoPdf(arq){
    const lib = await carregarPdfJs();
    const pdf = await lib.getDocument({ data: await arq.arrayBuffer() }).promise;
    const linhas = [];
    for (let p = 1; p <= Math.min(pdf.numPages, 30); p++){
      const itens = (await (await pdf.getPage(p)).getTextContent()).items.filter(i => i.str && i.str.trim());
      const porY = new Map();
      for (const it of itens){ const y = Math.round(it.transform[5]); if (!porY.has(y)) porY.set(y, []); porY.get(y).push(it); }
      for (const y of [...porY.keys()].sort((a, b) => b - a)){
        let s = "", fim = null;
        for (const it of porY.get(y).sort((a, b) => a.transform[4] - b.transform[4])){
          if (fim !== null) s += (it.transform[4] - fim) > 12 ? "  " : " ";
          s += it.str.trim(); fim = it.transform[4] + it.width;
        }
        linhas.push(s);
      }
    }
    return linhas.join("\n").trim();
  }

  function impDesenhar(){
    $("impCorpo").innerHTML = impLinhas.map((r, i) => {
      const c = impCadastro(r);
      return `<tr class="${r.erro ? "imp-erro" : ""}">
        <td><input type="date" data-i="${i}" data-k="data" value="${esc(r.data)}"></td>
        <td><input data-i="${i}" data-k="hora" value="${esc(r.hora)}" placeholder="00:00" maxlength="5" inputmode="numeric"></td>
        <td><input data-i="${i}" data-k="nome" value="${esc(r.nome)}" placeholder="Nome do paciente"></td>
        <td><input data-i="${i}" data-k="tel" value="${esc(r.tel)}"></td>
        <td><input data-i="${i}" data-k="proc" value="${esc(r.proc)}"></td>
        <td><input data-i="${i}" data-k="obs" value="${esc(r.obs)}"></td>
        <td><span class="imp-st imp-${c.st}">${c.txt}</span></td>
        <td><button type="button" class="imp-x" data-i="${i}" title="Remover linha">×</button></td></tr>`;
    }).join("") || `<tr><td colspan="8" class="nada">Nenhuma consulta ainda. Envie o PDF ou adicione uma linha.</td></tr>`;
  }

  async function impLerArquivo(arq){
    const m = t => { $("impMsg").className = "msg erro"; $("impMsg").textContent = t; };
    if (!arq) return;
    if (!/pdf$/i.test(arq.type || "") && !/\.pdf$/i.test(arq.name || "")) return m("Escolha um arquivo PDF.");
    if (arq.size > 8 * 1024 * 1024) return m("PDF muito grande (limite de 8 MB).");
    $("impMsg").textContent = ""; $("impNome").textContent = "Lendo " + arq.name + "...";
    const texto = await impTextoPdf(arq).catch(() => "");
    if (!texto){ $("impNome").textContent = ""; return m("Não consegui ler texto deste PDF. Se for uma imagem digitalizada, cole o texto no campo abaixo."); }
    $("impNome").innerHTML = `${esc(arq.name)} · <a href="#" id="impRem" style="color:var(--erro)">limpar</a>`;
    $("impTxt").value = texto; $("impTxtBox").open = true;
    impLinhas = impParseTexto(texto); impDesenhar();
    if (!impLinhas.length) m("Não encontrei consultas com data ou horário. Confira o texto ou ajuste na tabela.");
    $("impRem").onclick = ev => { ev.preventDefault(); impLinhas = []; $("impTxt").value = ""; $("impNome").textContent = ""; impDesenhar(); };
  }

  async function impImportar(){
    const m = t => { $("impMsg").className = "msg erro"; $("impMsg").textContent = t; };
    const linhas = impLinhas.filter(r => r.data || r.hora || r.nome || r.tel || r.proc || r.obs);
    if (!linhas.length) return m("Não há consultas para importar.");
    const profId = $("profAgenda").value;
    if (!profId) return m("Escolha o profissional na agenda antes de importar.");
    let erros = 0;
    linhas.forEach(r => { r.erro = !impDataIso(r.data) || !impHora(r.hora) || !r.nome.trim(); if (r.erro) erros++; });
    if (erros){ impDesenhar(); return m(`${erros} linha(s) sem data, horário ou paciente válidos. Corrija as linhas em vermelho.`); }
    const bate = linhas.filter(r => conflito(impDataIso(r.data), impHora(r.hora), 30));
    if (bate.length && !await confirmar(`${bate.length} horário(s) batem com consultas já marcadas. Importar mesmo assim?`)) return;

    $("impOk").disabled = true; $("impMsg").className = "msg"; $("impMsg").textContent = "Importando...";
    try {
      const mapa = new Map();
      linhas.forEach(r => { const c = impCadastro(r); if (c.id) mapa.set(impNorm(r.nome), c.id); });
      const novos = new Map();
      linhas.forEach(r => { const k = impNorm(r.nome); if (!mapa.has(k) && !novos.has(k)) novos.set(k, { nome: r.nome.trim(), telefone: r.tel.trim() || null }); });
      if (novos.size){
        const { data, error } = await sb.from("cidadaos").insert([...novos.values()].map(n => ({ unidade_id: unidade.id, nome: n.nome, telefone: n.telefone, ativo: true }))).select("id, nome");
        if (error) throw new Error("Erro ao criar o cadastro dos novos pacientes: " + error.message);
        (data || []).forEach(c => mapa.set(impNorm(c.nome), c.id));
      }
      const agenda = linhas.map(r => {
        const extra = impNorm(r.proc) && !TIPOS.some(t => impNorm(r.proc).includes(impNorm(t))) ? r.proc : "";
        return { unidade_id: unidade.id, profissional_id: profId, cidadao_id: mapa.get(impNorm(r.nome)),
          data: impDataIso(r.data), hora: impHora(r.hora), duracao_min: 30, tipo: impTipo(r.proc),
          observacao: [extra, r.obs].filter(Boolean).join(" · ") || null, status: "Agendado" };
      });
      const { error } = await sb.from("agendamentos").insert(agenda);
      if (error) throw new Error("Erro ao gravar as consultas: " + error.message);
      fecharModal();
      $("diaAgenda").value = agenda.map(a => a.data).sort()[0];
      aviso(`${agenda.length} consulta(s) importada(s).`);
      carregarAgenda();
    } catch (e){ $("impOk").disabled = false; m(e.message || "Erro ao importar."); }
  }

  async function abrirImportarAgenda(){
    impLinhas = []; impCids = [];
    abrirModal(`<h3>Importar agenda (PDF)</h3>
      <div class="sub imp-sub">Envie o PDF gerado no sistema de agenda do consultório. O app lê os atendimentos e mostra uma prévia para você conferir e corrigir antes de importar.</div>
      <div id="impDrop" class="imp-drop" tabindex="0">
        <b>Arraste o PDF para cá</b>
        <span>ou toque para escolher o arquivo (também dá para colar com Ctrl+V)</span>
      </div>
      <input type="file" id="impArq" accept="application/pdf" style="display:none">
      <div id="impNome" class="imp-nome"></div>
      <div class="imp-tab-wrap"><table class="imp-tab">
        <thead><tr><th>Data</th><th>Hora</th><th>Paciente</th><th>Telefone</th><th>Procedimento</th><th>Observações</th><th>Cadastro</th><th></th></tr></thead>
        <tbody id="impCorpo"></tbody></table></div>
      <button type="button" class="sec mini" id="impAdd" style="margin-top:10px">+ Adicionar linha</button>
      <details id="impTxtBox" class="imp-txt"><summary>Texto lido do PDF (ou cole aqui o texto da agenda)</summary>
        <textarea id="impTxt" rows="6" placeholder="Uma consulta por linha: data, hora, paciente..."></textarea></details>
      <div id="impMsg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button id="impOk">Importar</button></div>`, true);

    impDesenhar();
    const dz = $("impDrop");
    dz.onclick = () => $("impArq").click();
    dz.onkeydown = e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); $("impArq").click(); } };
    dz.ondragover = e => { e.preventDefault(); dz.classList.add("on"); };
    dz.ondragleave = () => dz.classList.remove("on");
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove("on"); impLerArquivo(e.dataTransfer.files[0]); };
    $("impArq").onchange = e => { impLerArquivo(e.target.files[0]); e.target.value = ""; };
    $("impAdd").onclick = () => { impLinhas.push({ data: "", hora: "", nome: "", tel: "", proc: "", obs: "" }); impDesenhar(); };
    $("impTxt").onchange = () => { impLinhas = impParseTexto($("impTxt").value); impDesenhar(); };
    $("impCorpo").oninput = e => {
      const i = e.target.dataset.i; if (i === undefined) return;
      if (e.target.dataset.k === "hora"){ const d = e.target.value.replace(/\D/g, "").slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d; }
      const r = impLinhas[+i]; r[e.target.dataset.k] = e.target.value; r.erro = false;
      const c = impCadastro(r), st = e.target.closest("tr").querySelector(".imp-st");
      st.className = `imp-st imp-${c.st}`; st.textContent = c.txt;
    };
    $("impCorpo").onclick = e => { const b = e.target.closest(".imp-x"); if (!b) return; impLinhas.splice(+b.dataset.i, 1); impDesenhar(); };
    $("impOk").onclick = impImportar;
    if (!impPasteOn){
      impPasteOn = true;
      document.addEventListener("paste", e => {
        if (!$("impDrop")) return;
        const f = [...(e.clipboardData?.files || [])].find(x => /pdf$/i.test(x.type) || /\.pdf$/i.test(x.name));
        if (f){ e.preventDefault(); impLerArquivo(f); }
      });
    }

    // lista de pacientes da unidade: só id, nome e nome social
    const { data, error } = await sb.from("cidadaos").select("id, nome, nome_social").eq("unidade_id", unidade.id).eq("ativo", true).limit(10000);
    if (error){ $("impMsg").className = "msg erro"; return $("impMsg").textContent = "Não consegui carregar os pacientes: " + error.message; }
    impCids = data || [];
    impDesenhar();
  }

  function imprimirAgenda(){
    const lista = linhasSemana(), ini = inicioSemana($("diaAgenda").value), cor = corDoc();
    const dias = [...new Set(lista.map(a => a.data))];
    const w = window.open("", "_blank"); if (!w) return alert("Libere as janelas (pop-up) para imprimir.");
    const bc = barraCabecalho("omni_ag_id", false);
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agenda ${dataBR(ini)}</title>${estiloImpressao(CSS_IMP_AGENDA)}
</head>
<body data-id="${bc.id}">${bc.html}
      <div class="cab"><div class="id-cli">${logoUni ? `<img src="${logoUni}">` : ""}<b>${esc(unidade.nome)}</b></div><div class="id-vazio"></div>
        <div style="text-align:right">Agenda de ${esc(profAgendaNome())}<br>${dataBR(ini)} a ${dataBR(somaDias(ini, 6))}</div></div>
      ${dias.length ? dias.map(d => `<h2>${DIAS_NOME[diaSemana(d)]}, ${dataBR(d)}</h2><table><tr><th>Hora</th><th>Paciente</th><th>Telefone</th><th>Tipo</th><th>Situação</th></tr>
        ${lista.filter(a => a.data === d).map(a => `<tr><td class="h">${horaHM(a.hora)}</td><td>${esc(nomeCid(a.cidadaos))}${a.observacao ? `<br><small>${esc(a.observacao)}</small>` : ""}</td>
          <td>${esc(a.cidadaos?.telefone || "")}</td><td>${esc(a.tipo)} · ${a.duracao_min} min</td><td>${esc(rotuloAg(a.status))}</td></tr>`).join("")}</table>`).join("")
        : '<div class="nada">Nenhuma consulta nesta semana.</div>'}
      ${bc.fim}</body></html>`);
    w.document.close();
  }

  // ================= INÍCIO: PAINEL DO DIA =================
  // Lê só 3 coisas: fila (de hoje + pendentes), agenda de hoje e amanhã, atendimentos esquecidos em rascunho
  let painelSoMinhas = true, painelCarregando = false;
  const minutosDesde = ts => Math.max(0, Math.round((Date.now() - new Date(ts)) / 60000));
  const fmtEspera = m => m < 60 ? m + " min" : Math.floor(m/60) + "h" + String(m % 60).padStart(2, "0");

  async function carregarPainel(){
    if (painelCarregando) return;
    painelCarregando = true;
    const tela = $("abaInicio");
    if (!tela.innerHTML.trim()) tela.innerHTML = '<div class="vazio">Montando o painel do dia...</div>';
    const hoje = hojeISO(), dAm = new Date(hoje + "T12:00"); dAm.setDate(dAm.getDate() + 1);
    const amanha = dAm.toISOString().slice(0,10), inicioDia = new Date(hoje + "T00:00").toISOString();
    let fi, ag, at;
    try {
      [fi, ag, at] = await Promise.all([
        sb.from("fila_atendimento")
          .select("id, status, origem, servico, chegada, inicio, observacao, agendamento_id, profissional_id, cidadao_id, risco, cidadaos(nome, nome_social, data_nascimento), profissionais!fila_atendimento_profissional_id_fkey(nome)")
          .eq("unidade_id", unidade.id).or(`chegada.gte.${inicioDia},status.in.(Aguardando,"Em atendimento")`).order("chegada"),
        sb.from("agendamentos").select("id, data, hora, duracao_min, tipo, status, profissional_id, cidadao_id, cidadaos(nome, nome_social, telefone)")
          .eq("unidade_id", unidade.id).in("data", [hoje, amanha]).order("hora"),
        sb.from("atendimentos").select("id, fila_id, cidadao_id, inicio, cidadaos(nome, nome_social), profissionais(nome)")
          .eq("unidade_id", unidade.id).eq("status", "Em andamento").lt("inicio", inicioDia).order("inicio")
      ]);
    } finally { painelCarregando = false; }
    const erro = [fi, ag, at].find(r => r.error);
    if (erro){ tela.innerHTML = `<div class="vazio">Erro ao montar o painel: ${esc(erro.error.message)}</div>`; return; }
    filaDoDia = fi.data;   // para os botões Escuta / Atender funcionarem daqui mesmo

    // ---- números do dia ----
    const fila = fi.data, aguard = fila.filter(f => f.status === "Aguardando");
    const emAt = fila.filter(f => f.status === "Em atendimento");
    const atendidosHoje = fila.filter(f => f.status === "Atendido" && f.chegada >= inicioDia);
    const souDaAgenda = colegas.some(c => c.id === usuario.id), soMinhas = painelSoMinhas && souDaAgenda;
    const agHojeTodos = ag.data.filter(a => a.data === hoje);
    const agHoje = agHojeTodos.filter(a => !soMinhas || a.profissional_id === usuario.id);
    const agAmanha = ag.data.filter(a => a.data === amanha && (!soMinhas || a.profissional_id === usuario.id));
    const validos = agHoje.filter(a => a.status !== "Cancelado");
    const faltas = agHoje.filter(a => a.status === "Faltou");

    // ---- alertas ----
    const alertas = [];
    const agora = new Date(), hmAgora = agora.toTimeString().slice(0,5);
    const mais15 = h => { const [H, M] = h.split(":").map(Number), m = H*60 + M + 15; return String(Math.floor(m/60)).padStart(2,"0") + ":" + String(m % 60).padStart(2,"0"); };
    const nomes = l => l.slice(0, 4).map(x => nomeCid(x.cidadaos)).join(", ") + (l.length > 4 ? ` e mais ${l.length - 4}` : "");
    const altos = aguard.filter(f => f.risco === "Alto");
    if (altos.length) alertas.push({ cor:"#d32f2f", tit:`${altos.length} com risco ALTO aguardando`, txt: nomes(altos), btn:"Ver fila", fn: () => abrirAba("fila") });
    const antigos = aguard.filter(f => f.chegada < inicioDia);
    if (antigos.length) alertas.push({ cor:"#9a5b00", tit:`${antigos.length} na fila desde outro dia`, txt: nomes(antigos) + " · atenda ou marque “Não aguardou”.", btn:"Ver fila", fn: () => abrirAba("fila") });
    const semEscuta = aguard.filter(f => !f.risco && f.chegada >= inicioDia && minutosDesde(f.chegada) >= 30);
    if (semEscuta.length) alertas.push({ cor:"#e0a100", tit:`${semEscuta.length} aguardando há mais de 30 min sem escuta inicial`, txt: nomes(semEscuta), btn:"Ver fila", fn: () => abrirAba("fila") });
    const atrasados = agHoje.filter(a => ["Agendado","Avisado","Confirmado"].includes(a.status) && mais15(horaHM(a.hora)) < hmAgora);
    if (atrasados.length) alertas.push({ cor:"#3a6ea5", tit:`${atrasados.length} agendado(s) de hoje ainda não chegaram`, txt: atrasados.slice(0, 4).map(a => horaHM(a.hora) + " " + nomeCid(a.cidadaos)).join(", ") + " · marque “Faltou” ou “Cidadão chegou”.", btn:"Abrir agenda", fn: () => irAgenda(atrasados[0].profissional_id, hoje) });
    at.data.forEach(a => alertas.push({ cor:"#7b4fc9", tit:"Atendimento de outro dia não finalizado",
      txt: `${nomeCid(a.cidadaos)} · iniciado em ${quando(a.inicio)}${a.profissionais ? " · " + a.profissionais.nome : ""}`, btn:"Continuar", fn: () => continuarAtendimento(a) }));
    const naoConf = agAmanha.filter(a => a.status === "Agendado");
    if (naoConf.length) alertas.push({ cor:"#2E5E66", tit:`${naoConf.length} consulta(s) de amanhã sem confirmação`, txt: "Confirme pelo WhatsApp para diminuir as faltas.", btn:"Confirmar", fn: () => confirmarAmanha(naoConf, amanha) });

    // ---- fila agora (mesma ordem da aba Fila) ----
    const pesoRisco = { "Alto":0, "Intermediário":1, "Baixo":2, "Não aguda":3 }, pr = f => f.risco ? pesoRisco[f.risco] : 4;
    const naFila = [...emAt, ...aguard].sort((a, b) => (a.status === b.status ? 0 : a.status === "Em atendimento" ? -1 : 1) || (pr(a) - pr(b)) || a.chegada.localeCompare(b.chegada));
    const linhaFila = f => {
      const cr = f.risco ? "r-" + f.risco.replace(/\s+/g, "-") : "";
      const espera = f.status !== "Aguardando" ? "" : f.chegada < inicioDia ? " · na fila desde " + new Date(f.chegada).toLocaleDateString("pt-BR", { day:"2-digit", month:"2-digit" })
        : " · esperando há " + fmtEspera(minutosDesde(f.chegada));
      const botoes = f.status === "Aguardando"
        ? `<button class="sec mini" data-pacao="escuta" data-pid="${f.id}">${f.risco ? "Refazer escuta" : "Escuta"}</button><button class="mini" data-pacao="iniciar" data-pid="${f.id}">Atender</button>`
        : `<button class="verde mini" data-pacao="abrir" data-pid="${f.id}">Abrir atendimento</button>`;
      return `<div class="item ${f.risco ? "com-risco " + cr : ""}">
        <div class="avatar">${esc(iniciais(nomeCid(f.cidadaos)))}</div>
        <div class="dados" data-pront="${f.cidadao_id}" title="Abrir prontuário"><b>${esc(nomeCid(f.cidadaos))}</b>
          <span>${esc(idade(f.cidadaos?.data_nascimento))} · ${esc(f.servico)}${espera}</span></div>
        ${f.risco ? `<span class="risco ${cr}">${esc(f.risco)}</span>` : ""}
        ${f.status === "Em atendimento" ? `<span class="st ${classeStatus(f.status)}">Em atendimento</span>` : ""}
        <div class="acoes-f">${botoes}</div></div>`;
    };
    const nomeProf = id => colegas.find(c => c.id === id)?.nome?.split(" ")[0] || "";
    const linhaAg = a => `<div class="item ${classeStatus(a.status)}" data-pag="${a.id}">
        <div class="pn-hora">${horaHM(a.hora)}</div>
        <div class="dados"><b style="${a.status === "Cancelado" ? "text-decoration:line-through;color:var(--suave)" : ""}">${esc(nomeCid(a.cidadaos))}</b>
          <span>${esc(a.tipo)}${soMinhas ? "" : " · " + esc(nomeProf(a.profissional_id))}</span></div>
        <span class="st ${classeStatus(a.status)}">${esc(a.status)}</span></div>`;

    const h = agora.getHours(), saud = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    const kpi = (n, rot, cor, ir) => `<button class="kpi" style="--c:${cor}" data-ir="${ir}"><b>${n}</b><span>${rot}</span></button>`;

    tela.innerHTML = `
      <div class="barra"><h2>${saud}, ${esc(usuario.nome.split(" ")[0])}</h2>
        <button class="sec mini" id="pn_atualizar">Atualizar</button></div>
      <div class="pn-sub">${esc(agora.toLocaleDateString("pt-BR", { weekday:"long", day:"numeric", month:"long" }).replace(/^./, x => x.toUpperCase()))} · ${esc(unidade.nome)} · atualizado às ${hmAgora}</div>

      <div class="kpis">
        ${kpi(aguard.length, "Aguardando na fila", "#e0a100", "fila")}
        ${kpi(emAt.length, "Em atendimento", "#7b4fc9", "fila")}
        ${kpi(validos.length, soMinhas ? "Minhas consultas hoje" : "Consultas hoje", "#3a6ea5", "agenda")}
        ${kpi(atendidosHoje.length, "Atendidos hoje", "#1e8e4e", "fila")}
        ${kpi(faltas.length, "Faltas hoje", "#555", "agenda")}
      </div>

      <div class="bloco" style="margin-bottom:12px"><h4><span>Alertas</span></h4>
        ${alertas.length ? alertas.map((a, i) => `<div class="pn-alerta" style="--c:${a.cor}">
            <div class="grow"><b>${esc(a.tit)}</b><small>${esc(a.txt)}</small></div>
            <button class="sec mini" data-alerta="${i}">${esc(a.btn)}</button></div>`).join("")
          : '<div class="pn-tudo-ok">✓ Tudo em dia. Nenhum alerta agora.</div>'}</div>

      <div class="painel-grade">
        <div class="bloco"><h4><span>Fila agora (${naFila.length})</span><button class="sec" data-ir="fila">Fila completa</button></h4>
          <div class="lista fila">${naFila.length ? naFila.slice(0, 8).map(linhaFila).join("") : '<div class="vazio">Ninguém aguardando.</div>'}</div>
          ${naFila.length > 8 ? `<div class="nada" style="margin-top:6px">E mais ${naFila.length - 8} na fila.</div>` : ""}
          <div style="margin-top:10px"><button class="mini" id="pn_addfila">+ Adicionar paciente à sala de espera</button></div></div>

        <div class="bloco"><h4><span>Consultas de hoje (${validos.length})</span>
            ${souDaAgenda ? `<span class="seg" style="flex:none;margin-right:6px"><button data-pmin="1" class="${soMinhas ? "on" : ""}">Minhas</button><button data-pmin="0" class="${soMinhas ? "" : "on"}">Unidade</button></span>` : ""}
            <button class="sec" data-ir="agenda">Agenda</button></h4>
          <div class="lista">${agHoje.length ? agHoje.map(linhaAg).join("") : `<div class="vazio">Nenhuma consulta marcada para hoje${soMinhas ? " na sua agenda" : ""}.</div>`}</div></div>
      </div>`;

    // ---- ações ----
    $("pn_atualizar").onclick = () => carregarPainel();
    $("pn_addfila").onclick = () => novoNaFila();
    tela.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => abrirAba(b.dataset.ir));
    tela.querySelectorAll("[data-alerta]").forEach(b => b.onclick = () => alertas[+b.dataset.alerta].fn());
    tela.querySelectorAll("[data-pacao]").forEach(b => b.onclick = () => acaoFila(b.dataset.pacao, b.dataset.pid));
    tela.querySelectorAll("[data-pront]").forEach(d => d.onclick = () => irProntuario(d.dataset.pront, { aba: "inicio", rotulo: "Início", depois: carregarPainel }));
    tela.querySelectorAll("[data-pmin]").forEach(b => b.onclick = () => { painelSoMinhas = b.dataset.pmin === "1"; carregarPainel(); });
    tela.querySelectorAll("[data-pag]").forEach(d => d.onclick = () => {
      const a = agHoje.find(x => x.id === d.dataset.pag); if (a) irAgenda(a.profissional_id, hoje, a.id); });
  }

  // abre a agenda num profissional e dia (e, se quiser, já abre um agendamento)
  async function irAgenda(profId, dia, agId){
    if (profId && colegas.some(c => c.id === profId)) $("profAgenda").value = profId;
    $("diaAgenda").value = dia;
    abrirAba("agenda", false);
    await carregarAgenda();
    if (agId) abrirAgendamento(agId);
  }

  // atendimento esquecido em rascunho: busca a passagem na fila e reabre
  async function continuarAtendimento(a){
    const { data: f, error } = await sb.from("fila_atendimento")
      .select("id, status, origem, servico, chegada, observacao, agendamento_id, profissional_id, cidadao_id, risco, cidadaos(nome, nome_social, data_nascimento)")
      .eq("id", a.fila_id).maybeSingle();
    if (error || !f){ alert("Não encontrei a passagem na fila deste atendimento." + (error ? "\n" + error.message : "")); return; }
    abrirAtendimento(f);
  }

  // confirmar as consultas de amanhã (WhatsApp + marcar Confirmado)
  function confirmarAmanha(lista, dia){
    abrirModal(`<h3>Confirmar consultas de amanhã</h3><div class="sub">${dataBR(dia)} · ${lista.length} sem confirmação</div>
      <div style="margin-top:8px">${lista.map(a => `<div class="linha" data-cf="${a.id}">
        <div class="pn-hora">${horaHM(a.hora)}</div>
        <div class="grow"><b>${esc(nomeCid(a.cidadaos))}</b><small>${esc(a.tipo)} · ${esc(colegas.find(c => c.id === a.profissional_id)?.nome || "")}${a.cidadaos?.telefone ? " · " + esc(a.cidadaos.telefone) : " · sem telefone"}</small></div>
        ${a.cidadaos?.telefone ? `<button class="sec mini" data-cfw="${a.id}">WhatsApp</button>` : ""}
        <button class="mini" data-cfok="${a.id}">Confirmado</button></div>`).join("")}</div>
      <div class="nada" style="margin-top:8px">Mande a mensagem e, quando o paciente responder SIM, clique em “Confirmado”.</div>
      <div class="acoes"><button class="sec" id="cf_fechar">Fechar</button></div>`, true);
    $("cf_fechar").onclick = () => { fecharModal(); carregarPainel(); };
    $("modal").querySelectorAll("[data-cfw]").forEach(b => b.onclick = () => {
      const a = lista.find(x => x.id === b.dataset.cfw); let tel = soDigitos(a.cidadaos.telefone); if (tel.length <= 11) tel = "55" + tel;
      window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msgConsulta(a))}`, "_blank"); });
    $("modal").querySelectorAll("[data-cfok]").forEach(b => b.onclick = async () => {
      b.disabled = true;
      const { error } = await sb.from("agendamentos").update({ status: "Confirmado" }).eq("id", b.dataset.cfok);
      if (error){ b.disabled = false; alert("Erro: " + error.message); return; }
      b.outerHTML = '<span class="st s-Confirmado">✓ Confirmado</span>';
    });
  }

  // ================= FILA =================
  const SERVICOS = ['Odontologia','Escuta inicial','Consulta médica','Consulta de enfermagem','Curativo','Vacina','Procedimentos','Exames','Outros'];
  let filaDoDia = [];

  async function carregarFila(){
    const inicioDia = new Date(hojeISO() + "T00:00").toISOString();
    const { data, error } = await sb.from("fila_atendimento")
      .select("id, status, origem, servico, chegada, inicio, fim, observacao, agendamento_id, profissional_id, cidadao_id, risco, cidadaos(nome, nome_social, data_nascimento), profissionais!fila_atendimento_profissional_id_fkey(nome)")
      .eq("unidade_id", unidade.id)
      .or(`chegada.gte.${inicioDia},status.in.(Aguardando,"Em atendimento")`)   // pendentes de outros dias continuam na fila
      .order("chegada");
    if (error){ $("listaFila").innerHTML = `<div class="vazio">Erro: ${esc(error.message)}</div>`; return; }
    filaDoDia = data;
    // ações feitas a partir do painel (escuta, não aguardou) também atualizam o painel
    if (!$("abaInicio").classList.contains("oculto")) carregarPainel();

    const n = s => data.filter(f => f.status === s).length;
    $("resumoFila").innerHTML = `<div><b>${n("Aguardando")}</b>Aguardando</div>
      <div><b>${n("Em atendimento")}</b>Em atendimento</div>
      <div><b>${n("Atendido")}</b>Atendidos</div>
      <div><b>${n("Não aguardou")}</b>Não aguardaram</div>`;

    if (!data.length){ $("listaFila").innerHTML = '<div class="vazio">Ninguém na fila hoje.</div>'; return; }

    const ordem = { "Em atendimento":0, "Aguardando":1, "Atendido":2, "Não aguardou":3 };
    const pesoRisco = { "Alto":0, "Intermediário":1, "Baixo":2, "Não aguda":3 };
    const pr = f => f.risco ? pesoRisco[f.risco] : 4;
    const lista = [...data].sort((a,b) => (ordem[a.status]-ordem[b.status]) || (pr(a)-pr(b)) || a.chegada.localeCompare(b.chegada));
    $("listaFila").innerHTML = lista.map(f => {
      let botoes = "";
      if (f.status === "Aguardando") botoes = `
        <button class="${f.risco ? "sec " : ""}mini" data-acao="escuta" data-id="${f.id}">${f.risco ? "Refazer escuta" : "Escuta inicial"}</button>
        <button class="${f.risco ? "" : "sec "}mini" data-acao="iniciar" data-id="${f.id}">Atender</button>
        <button class="sec mini" data-acao="naoaguardou" data-id="${f.id}">Não aguardou</button>`;
      if (f.status === "Em atendimento") botoes = `<button class="verde mini" data-acao="abrir" data-id="${f.id}">Abrir atendimento</button>`;
      const cr = f.risco ? "r-" + f.risco.replace(/\s+/g, "-") : "";
      return `<div class="item ${f.risco ? "com-risco " + cr : ""}">
        <div class="avatar">${esc(iniciais(nomeCid(f.cidadaos)))}</div>
        <div class="dados" data-pront="${f.cidadao_id}" title="Abrir prontuário"><b>${esc(nomeCid(f.cidadaos))}</b>
          <span>${esc(idade(f.cidadaos?.data_nascimento))} · chegou ${new Date(f.chegada).toDateString() === new Date().toDateString() ? horaDe(f.chegada)
            : "em " + new Date(f.chegada).toLocaleDateString("pt-BR") + " às " + horaDe(f.chegada)} · ${esc(f.servico)}${f.profissionais ? " · " + esc(f.profissionais.nome) : ""} · ${esc(f.origem)}${f.observacao ? " · " + esc(f.observacao) : ""}</span></div>
        ${f.risco ? `<span class="risco ${cr}">${esc(f.risco)}</span>` : ""}
        <span class="st ${classeStatus(f.status)}">${esc(f.status)}</span>
        <div class="acoes-f">${botoes}</div></div>`;
    }).join("");
    $("listaFila").querySelectorAll("[data-acao]").forEach(b => b.onclick = () => acaoFila(b.dataset.acao, b.dataset.id));
    $("listaFila").querySelectorAll("[data-pront]").forEach(d => d.onclick = () => irProntuario(d.dataset.pront, { aba: "fila", rotulo: "Fila de atendimento", depois: carregarFila }));
  }

  async function acaoFila(acao, id){
    const f = filaDoDia.find(x => x.id === id);
    if (acao === "escuta") return abrirEscuta(f);
    voltarAtend = "fila";
    if (acao === "abrir") return abrirAtendimento(f);
    const agora = new Date().toISOString();
    let mudanca, statusAg = null;
    if (acao === "iniciar"){ mudanca = { status: "Em atendimento", inicio: agora, profissional_id: f.profissional_id ?? usuario.id }; statusAg = "Em atendimento"; }
    if (acao === "finalizar"){ mudanca = { status: "Atendido", fim: agora }; statusAg = "Atendido"; }
    if (acao === "naoaguardou"){ if (!await confirmar("Marcar que o paciente não aguardou?")) return; mudanca = { status: "Não aguardou", fim: agora }; statusAg = "Faltou"; }
    const { error } = await sb.from("fila_atendimento").update(mudanca).eq("id", id);
    if (error){ alert("Erro: " + error.message); return; }
    if (f.agendamento_id && statusAg) await sb.from("agendamentos").update({ status: statusAg }).eq("id", f.agendamento_id);
    if (acao === "iniciar") return abrirAtendimento({ ...f, ...mudanca });
    carregarFila();
  }

  // ================= ESCUTA INICIAL =================
  const MOTIVOS = ["Dor de dente","Sangramento gengival","Inchaço / abscesso","Dente quebrado / trauma",
    "Ferida na boca","Prótese quebrada / machucando","Revisão / check-up","Primeira consulta odontológica",
    "Continuidade de tratamento","Febre","Dor de cabeça","Pressão alta","Renovação de receita","Outro"];
  const RISCOS = [
    ["Alto","Vermelho · atendimento imediato"], ["Intermediário","Amarelo · prioridade"],
    ["Baixo","Verde · pode aguardar"], ["Não aguda","Azul · sem urgência"]];

  function abrirEscuta(f){
    const campo = (nome, rot, extra = "") => `<div><label>${rot}</label><input id="es_${nome}" inputmode="decimal" ${extra}></div>`;
    abrirModal(`<h3>Escuta inicial</h3>
      <div class="sub">${esc(nomeCid(f.cidadaos))} · ${esc(idade(f.cidadaos?.data_nascimento))} · chegou ${horaDe(f.chegada)}</div>

      <label class="obrig">Motivo da consulta</label>
      <input id="es_motivo" list="listaMotivos" placeholder="Escolha ou digite" value="${esc(f.observacao && MOTIVOS.includes(f.observacao) ? f.observacao : "")}">
      <datalist id="listaMotivos">${MOTIVOS.map(m => `<option value="${m}">`).join("")}</datalist>
      <label>Descrição</label>
      <textarea id="es_desc" rows="2" placeholder="O que o paciente relata">${esc(f.observacao && !MOTIVOS.includes(f.observacao) ? f.observacao : "")}</textarea>

      <label style="margin-top:16px;font-weight:700;color:var(--azul)">SINAIS VITAIS</label>
      <div class="grade g3">
        <div><label>Pressão (mmHg)</label>
          <div style="display:flex;gap:4px;align-items:center"><input id="es_pas" inputmode="numeric" placeholder="120">
          <span>/</span><input id="es_pad" inputmode="numeric" placeholder="80"></div></div>
        ${campo("fc","Freq. cardíaca (bpm)")}
        ${campo("fr","Freq. respiratória (mpm)")}
        ${campo("temp","Temperatura (°C)")}
        ${campo("sat","Saturação O₂ (%)")}
        ${campo("dor","Dor (0 a 10)")}
        ${campo("glic","Glicemia (mg/dL)")}
        <div><label>Momento da glicemia</label><select id="es_glicm"><option value=""></option>
          <option>Jejum</option><option>Pré-prandial</option><option>Pós-prandial</option><option>Não especificado</option></select></div>
        ${campo("peso","Peso (kg)")}
        ${campo("alt","Altura (cm)")}
      </div>
      <div id="es_imc" class="imc"></div>

      <label class="obrig" style="margin-top:16px">Classificação de risco</label>
      <div class="opcoes-risco">${RISCOS.map(([r, d]) => `<label class="r-${r.replace(/\s+/g,"-")}">
        <input type="radio" name="es_risco" value="${r}" ${f.risco === r ? "checked" : ""}>
        <span>${r}<br><small style="font-weight:400;color:var(--suave)">${d}</small></span></label>`).join("")}</div>

      <label class="obrig" style="margin-top:14px">Desfecho</label>
      <select id="es_desf">
        <option>Atendimento no dia</option><option>Liberar paciente</option><option>Agendar consulta</option></select>
      <label>Observação</label><input id="es_obs">

      <div id="es_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button>
        <button id="es_salvar">Salvar escuta</button></div>`, true);

    const num = id => { const v = $(id).value.replace(",", ".").trim(); return v === "" ? null : Number(v); };
    const atualizaIMC = () => {
      const p = num("es_peso"), a = num("es_alt");
      if (p && a){
        const imc = p / Math.pow(a/100, 2);
        const faixa = imc < 18.5 ? "baixo peso" : imc < 25 ? "adequado" : imc < 30 ? "sobrepeso" : "obesidade";
        $("es_imc").textContent = `IMC ${imc.toFixed(1).replace(".", ",")} · ${faixa}`;
      } else $("es_imc").textContent = "";
    };
    $("es_peso").oninput = $("es_alt").oninput = atualizaIMC;
    setTimeout(() => $("es_motivo").focus(), 50);

    $("es_salvar").onclick = async () => {
      const erro = t => { $("es_msg").className = "msg erro"; $("es_msg").textContent = t; };
      const motivo = $("es_motivo").value.trim();
      const risco = document.querySelector('input[name="es_risco"]:checked')?.value;
      if (!motivo) return erro("Informe o motivo da consulta.");
      if (!risco) return erro("Escolha a classificação de risco.");
      const nums = { pa_sistolica:"es_pas", pa_diastolica:"es_pad", freq_cardiaca:"es_fc", freq_respiratoria:"es_fr",
        temperatura:"es_temp", saturacao:"es_sat", dor_escala:"es_dor", glicemia:"es_glic", peso_kg:"es_peso", altura_cm:"es_alt" };
      const reg = {
        unidade_id: unidade.id, cidadao_id: f.cidadao_id, fila_id: f.id,
        motivo, descricao: $("es_desc").value.trim() || null, risco,
        desfecho: $("es_desf").value, observacao: $("es_obs").value.trim() || null,
        glicemia_momento: $("es_glicm").value || null };
      for (const [col, id] of Object.entries(nums)){
        const v = num(id);
        if (v !== null && isNaN(v)) return erro("Confira os números dos sinais vitais.");
        reg[col] = v;
      }
      if ((reg.pa_sistolica === null) !== (reg.pa_diastolica === null)) return erro("Preencha os dois valores da pressão.");

      $("es_salvar").disabled = true;
      const { error } = await sb.from("escutas_iniciais").insert(reg);
      if (error){
        $("es_salvar").disabled = false;
        return erro(error.message.includes("check") ? "Algum sinal vital está fora do normal possível. Confira os valores." : "Erro: " + error.message);
      }
      // atualiza a fila conforme o desfecho
      const mud = { risco };
      if (reg.desfecho !== "Atendimento no dia"){ mud.status = "Atendido"; mud.fim = new Date().toISOString(); }
      await sb.from("fila_atendimento").update(mud).eq("id", f.id);
      if (mud.status && f.agendamento_id) await sb.from("agendamentos").update({ status: "Atendido" }).eq("id", f.agendamento_id);
      fecharModal(); carregarFila();
      if (reg.desfecho === "Agendar consulta"){ abrirAba("agenda"); }
    };
  }

  function novoNaFila(){
    abrirModal(`<h3>Adicionar à fila</h3><div class="sub">Demanda espontânea · hoje</div>
      ${htmlEscolherCidadao()}
      <div class="grade">
        <div><label>Serviço</label><select id="fiServ">${SERVICOS.map(s => `<option>${s}</option>`).join("")}</select></div>
        <div><label>Profissional</label><select id="fiProf"><option value="">Qualquer um</option>
          ${colegas.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join("")}</select></div>
      </div>
      <label>Observação</label><input id="fiObs" placeholder="Ex.: dor de dente desde ontem">
      <div id="fiMsg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button id="fiSalvar">Adicionar</button></div>`);
    ligarEscolherCidadao();
    $("fiSalvar").onclick = async () => {
      if (!cidadaoEscolhido){ $("fiMsg").className = "msg erro"; $("fiMsg").textContent = "Escolha o paciente."; return; }
      $("fiSalvar").disabled = true;
      const { error } = await sb.from("fila_atendimento").insert({
        unidade_id: unidade.id, cidadao_id: cidadaoEscolhido.id, origem: "Demanda espontânea",
        servico: $("fiServ").value, profissional_id: $("fiProf").value || null,
        observacao: $("fiObs").value.trim() || null });
      if (error){ $("fiSalvar").disabled = false; $("fiMsg").className = "msg erro"; $("fiMsg").textContent = "Erro: " + error.message; return; }
      fecharModal(); carregarFila();
    };
  }

  // ================= CIDADÃOS =================
  async function consultaCidadaos(termo, limite){
    let q = sb.from("cidadaos").select("id, nome, nome_social, cpf, cns, data_nascimento")
      .eq("unidade_id", unidade.id).eq("ativo", true).order("nome").limit(limite);
    if (termo){
      const dig = soDigitos(termo);
      if (dig.length >= 3 && dig.length === termo.replace(/[.\-\s]/g, "").length) q = q.or(`cpf.ilike.%${dig}%,cns.ilike.%${dig}%`);
      else { const t = termo.replace(/[,%()]/g, " "); q = q.or(`nome.ilike.%${t}%,nome_social.ilike.%${t}%`); }
    }
    const { data, error } = await q;
    if (error) throw error;
    return data;
  }

  let timerBusca;
  $("busca").addEventListener("input", () => { clearTimeout(timerBusca); timerBusca = setTimeout(buscar, 300); });

  async function buscar(){
    const termo = $("busca").value.trim();
    let data;
    try { data = await consultaCidadaos(termo, 50); }
    catch(e){ $("lista").innerHTML = `<div class="vazio">Erro ao carregar: ${esc(e.message)}</div>`; return; }
    if (!data.length){
      $("lista").innerHTML = `<div class="vazio">${termo ? "Nenhum paciente encontrado." : "Nenhum paciente cadastrado ainda. Clique em + Novo paciente."}</div>`;
      return;
    }
    $("lista").innerHTML = data.map(c => {
      const docs = [c.cpf ? "CPF " + fmtCPF(c.cpf) : "", c.cns ? "CNS " + c.cns : ""].filter(Boolean).join(" · ");
      return `<div class="item" data-id="${c.id}">
        <div class="avatar">${esc(iniciais(nomeCid(c)))}</div>
        <div class="dados"><b>${esc(nomeCid(c))}</b>
          <span>${esc(idade(c.data_nascimento))}${c.data_nascimento ? " · " + dataBR(c.data_nascimento) : ""}${docs ? " · " + esc(docs) : ""}</span></div></div>`;
    }).join("");
    document.querySelectorAll("#lista .item").forEach(el => el.onclick = () => { scrollLista = window.scrollY; voltarPara = null; abrirProntuario(el.dataset.id); });
  }

  const form = $("formCidadao");
  async function abrirForm(id){
    await financasPronto;
    $("formPagamento").innerHTML = htmlFormPagamento();   // só aparece se os SQLs do financeiro foram rodados
    form.reset(); $("msgForm").textContent = "";
    editandoId = id || null;
    $("tituloForm").textContent = id ? "Editar paciente" : "Novo paciente";
    if (id){
      const { data, error } = await sb.from("cidadaos").select("*").eq("id", id).single();
      if (error){ alert("Não foi possível abrir: " + error.message); return; }
      for (const el of form.elements){
        if (!el.name || !(el.name in data)) continue;
        if (el.type === "checkbox") el.checked = !!data[el.name];
        else el.value = el.name === "cpf" ? fmtCPF(data[el.name]) : (data[el.name] ?? "");
      }
    }
    mostrarCamposConvenio();
    secaoCid("secForm");
    window.scrollTo(0, 0);
  }
  function secaoCid(nome){ ["secLista","secForm","secProntuario"].forEach(s => $(s).classList.toggle("oculto", s !== nome)); }
  function fecharForm(){ if (prontuarioId) abrirProntuario(prontuarioId); else secaoCid("secLista"); }

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const d = {};
    for (const el of form.elements){
      if (!el.name) continue;
      if (el.type === "checkbox") d[el.name] = el.checked;
      else { const v = el.value.trim(); d[el.name] = v === "" ? null : v; }
    }
    d.cpf = d.cpf ? soDigitos(d.cpf) : null;
    d.cns = d.cns ? soDigitos(d.cns) : null;
    d.cep = d.cep ? soDigitos(d.cep) : null;
    d.uf  = d.uf ? d.uf.toUpperCase() : null;
    if (d.cpf && d.cpf.length !== 11) return erroForm("O CPF precisa ter 11 números.");
    if (d.cns && d.cns.length !== 15) return erroForm("O Cartão SUS precisa ter 15 números.");
    if ("pagamento" in d){
      if (d.pagamento === "Convênio" && !d.convenio_id) return erroForm("Escolha qual é o convênio do paciente.");
      if (d.pagamento !== "Convênio") d.convenio_id = d.convenio_carteirinha = d.convenio_validade = null;
    }
    $("btnSalvar").disabled = true;
    const res = editandoId
      ? await sb.from("cidadaos").update(d).eq("id", editandoId)
      : await sb.from("cidadaos").insert({ ...d, unidade_id: unidade.id });
    $("btnSalvar").disabled = false;
    if (res.error){
      const m = res.error.message;
      if (m.includes("cidadaos_cpf_key")) return erroForm("Já existe um cidadão com esse CPF.");
      if (m.includes("cidadaos_cns_key")) return erroForm("Já existe um cidadão com esse Cartão SUS.");
      return erroForm("Erro ao salvar: " + m);
    }
    fecharForm(); buscar();
  });
  function erroForm(t){ $("msgForm").className = "msg erro"; $("msgForm").textContent = t; }

  // ================= FOLHA DE ROSTO =================
  let prontuarioId = null;

  const ALERGIAS_RAPIDAS = ["Dipirona","Penicilina / Amoxicilina","Ibuprofeno / AINEs","AAS","Anestésico local","Látex","Iodo","Sulfa","Cefalosporina"];
  const PROBLEMAS_RAPIDOS = ["Hipertensão arterial","Diabetes mellitus","Gestante","Cardiopatia","Asma","Epilepsia",
    "Distúrbio de coagulação","Doença renal","Hepatopatia","HIV","Tabagismo","Prótese valvar / endocardite prévia"];
  const MEDS_RAPIDOS = [["Varfarina",true],["Rivaroxabana",true],["AAS 100 mg",true],["Clopidogrel",true],
    ["Alendronato (bisfosfonato)",true],["Insulina",true],["Losartana 50 mg",false],["Metformina 850 mg",false],
    ["Enalapril 10 mg",false],["Hidroclorotiazida 25 mg",false]];

  const quando = ts => { const d = new Date(ts);
    return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}); };

  // ---- Prontuário: cabeçalho do paciente + abas (cada aba só aparece para quem tem acesso) ----
  let prontuarioAba = "menu";
  const ABAS_PRONT = [
    ["geral", "Visão geral", () => true, "📋"],
    ["odonto", "Odontograma", () => pode("prontuario"), "🦷"],
    ["atend", "Atendimentos", () => pode("prontuario"), "🩺"],
    ["docs", "Documentos", () => pode("prontuario"), "📄"],
    ["exames", "Exames", () => pode("prontuario"), "🔬"],
    ["fotos", "Fotos", () => pode("prontuario"), "📷"],
    ["orc", "Orçamentos", () => pode("financeiro"), "🧾"],
    ["pag", "Pagamentos", () => pode("financeiro"), "💰"],
    ["ag", "Agendamentos", () => pode("agenda") || pode("pacientes"), "📅"]
  ];
  async function abrirProntuario(id, aba){
    if (id !== prontuarioId) subPilhaPront = [];          // ficha de outro paciente: recomeça o histórico das abas
    const abaInicial = () => ehCelular() ? "menu" : "geral";
    if (aba) prontuarioAba = aba; else if (id !== prontuarioId) prontuarioAba = abaInicial();
    if (prontuarioAba === "menu" && !ehCelular()) prontuarioAba = "geral";   // no computador as abas ficam lado a lado
    if (prontuarioAba !== "menu" && !ABAS_PRONT.find(x => x[0] === prontuarioAba)?.[2]()) prontuarioAba = abaInicial();
    prontuarioId = id;
    await financasPronto;
    secaoCid("secProntuario");
    if (!$("pr_corpo") || $("secProntuario").dataset.cid !== id){
      $("secProntuario").innerHTML = '<div class="vazio">Carregando prontuário...</div>';
      window.scrollTo(0, 0);
    }
    const [cid, ale, pro, med] = await Promise.all([
      sb.from("cidadaos").select("*").eq("id", id).single(),
      sb.from("alergias").select("id, substancia, categoria, criticidade, reacao").eq("cidadao_id", id).eq("ativo", true).order("criticidade"),
      sb.from("problemas").select("id, descricao, codigo, atencao, situacao, inicio").eq("cidadao_id", id).neq("situacao", "Resolvido").order("criado_em"),
      sb.from("medicamentos_uso").select("id, nome, posologia, atencao").eq("cidadao_id", id).eq("ativo", true).order("criado_em")
    ]);
    if (prontuarioId !== id) return;
    const erro = [cid, ale, pro, med].find(r => r.error);
    if (erro){ $("secProntuario").innerHTML = `<div class="vazio">Erro: ${esc(erro.error.message)}</div>`; return; }
    const c = cid.data, saude = { alergias: ale.data, problemas: pro.data, meds: med.data };
    const abas = ABAS_PRONT.filter(x => x[2]());

    $("secProntuario").dataset.cid = id;
    $("secProntuario").innerHTML = `
      <div class="barra pr-barra"><h2>Prontuário</h2>
        ${pode("agenda") ? `<button class="sec" id="fr_agendar">Agendar</button>` : ""}
        <button class="sec" onclick="abrirForm('${c.id}')">Editar cadastro</button></div>
      <div class="fr-topo">
        <div class="avatar">${esc(iniciais(nomeCid(c)))}</div>
        <div class="quem"><div class="fr-nome"><b>${esc(nomeCid(c))}</b>
          ${c.telefone ? `<span class="fr-tel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>${esc(fmtTel(c.telefone))}</span>`
            : `<span class="fr-tel-add"><input id="fr_tel" inputmode="tel" maxlength="15" placeholder="Adicionar telefone" title="Digite o telefone e aperte Enter"></span>`}</div>
          ${c.nome_social ? `<span>Nome civil: ${esc(c.nome)}</span>` : ""}
          <span>${[idade(c.data_nascimento), c.sexo].filter(Boolean).map(esc).join(" · ")}</span>
          ${htmlPagamentoPaciente(c)}</div>
      </div>
      <nav class="pr-abas">${abas.map(([k, t]) => `<button data-pra="${k}" class="${k === prontuarioAba ? "on" : ""}">${t}</button>`).join("")}</nav>
      <div id="pr_menu" class="pr-caixas ${prontuarioAba === "menu" ? "" : "oculto"}">${abas.map(([k, t, , ic]) => `<button data-pra="${k}"><span class="ic">${ic}</span><span class="rot">${t}</span></button>`).join("")}</div>
      <div id="pr_corpo" class="${prontuarioAba === "menu" ? "oculto" : ""}"><div class="vazio">Carregando...</div></div>`;
    $("secProntuario").querySelectorAll("[data-pra]").forEach(b => b.onclick = () => {
      const novaAba = b.dataset.pra;
      if (novaAba !== prontuarioAba){ subPilhaPront.push(prontuarioAba); if (subPilhaPront.length > 30) subPilhaPront.shift(); }
      abrirProntuario(id, novaAba);
    });
    if ($("fr_agendar")) $("fr_agendar").onclick = () => agendarPaciente(c);
    ligarTelefoneRapido(c);
    if (prontuarioAba === "menu"){ window.scrollTo(0, 0); return; }
    await ({ geral: prGeral, odonto: prOdonto, atend: prAtendimentos, docs: prDocumentos, fotos: prFotos, orc: prOrcamentos, pag: prPagamentos, ag: prAgendamentos, exames: prExames })[prontuarioAba]?.(c, saude);
  }
  // telefone: (92) 90000-0000 ou (92) 3000-0000, formatando enquanto digita
  function fmtTel(v){        // para exibir: só reformata números com DDD (10 ou 11 dígitos); outros ficam como foram salvos
    const n = soDigitos(v || "").length;
    return n === 10 || n === 11 ? mascaraTel(v) : (v || "");
  }
  function mascaraTel(v){
    const d = soDigitos(v || "").slice(0, 11);
    if (d.length <= 2) return d.length ? "(" + d : "";
    const resto = d.slice(2), corte = d.length === 11 ? 5 : 4;
    return `(${d.slice(0, 2)}) ${resto.length > corte ? resto.slice(0, corte) + "-" + resto.slice(corte) : resto}`;
  }
  // paciente sem telefone: campo no topo do prontuário que salva na hora
  function ligarTelefoneRapido(c){
    const inp = $("fr_tel"); if (!inp) return;
    let salvando = false;
    inp.oninput = () => { inp.value = mascaraTel(inp.value); inp.classList.remove("erro"); };
    const salvar = async () => {
      const d = soDigitos(inp.value);
      if (salvando || !d) return;
      if (d.length < 10){ inp.classList.add("erro"); inp.title = "Telefone incompleto: DDD + número"; return; }
      salvando = true; inp.disabled = true;
      const { error } = await sb.from("cidadaos").update({ telefone: mascaraTel(d) }).eq("id", c.id);
      if (error){ salvando = false; inp.disabled = false; return alert("Não foi possível salvar o telefone: " + error.message); }
      abrirProntuario(c.id, prontuarioAba);
    };
    inp.onkeydown = e => { if (e.key === "Enter"){ e.preventDefault(); salvar(); } };
    inp.onblur = salvar;
  }
  // girou o celular / redimensionou a janela: troca entre caixinhas e abas lado a lado
  matchMedia("(max-width:700px), (orientation:landscape) and (max-height:500px)").addEventListener?.("change", () => {
    if (!prontuarioId || $("secProntuario").classList.contains("oculto")) return;
    if (!ehCelular() && prontuarioAba === "menu") abrirProntuario(prontuarioId, "geral");
    else abrirProntuario(prontuarioId, prontuarioAba);
  });
  const prCorpo = html => { const el = $("pr_corpo"); if (el) el.innerHTML = html; return el; };
  const nomeColega = pid => colegas.find(x => x.id === pid)?.nome || "";
  // padrão dos balões do prontuário: "Título · quantidade"
  const titQtd = (t, n) => esc(t) + (n ? ` · ${n}` : "");

  // Visão geral: consultas marcadas, cuidados de saúde, sinais vitais e dados do cadastro
  async function prGeral(c, saude){
    const [prox, escR, rxR] = await Promise.all([
      pode("agenda") || pode("pacientes") ? sb.from("agendamentos").select("data, hora, tipo, status, profissional_id").eq("cidadao_id", c.id).gte("data", hojeISO())
        .in("status", ["Agendado", "Avisado", "Confirmado"]).order("data").order("hora").limit(5) : { data: [] },
      pode("prontuario") ? sb.from("escutas_iniciais").select("*").eq("cidadao_id", c.id).order("realizada_em", { ascending: false }).limit(1) : { data: [] },
      pode("prontuario") ? sb.from("prescricoes").select("*").eq("cidadao_id", c.id).order("criado_em", { ascending: false }).limit(5) : { data: [] }
    ]);
    if (prontuarioId !== c.id) return;
    const ult = escR.data?.[0], rxs = rxR.data || [];
    const v = (rot, val, un = "") => `<div>${rot}<b>${val ?? "–"}${val != null && un ? " " + un : ""}</b></div>`;
    const imc = ult?.peso_kg && ult?.altura_cm ? (ult.peso_kg / Math.pow(ult.altura_cm / 100, 2)).toFixed(1).replace(".", ",") : null;
    const linha = (conteudo, tipo, idItem) => `<div class="linha"><div class="grow">${conteudo}</div>
      <button class="x" title="Remover" data-tipo="${tipo}" data-id="${idItem}">×</button></div>`;
    const dado = (r, t) => t ? `<div class="pr-dado"><span>${r}</span><b>${esc(t)}</b></div>` : "";
    const endCompleto = [[c.logradouro, c.numero].filter(Boolean).join(", "), c.complemento, c.bairro,
      [c.municipio, c.uf].filter(Boolean).join("/"), c.cep ? "CEP " + String(c.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2") : ""].filter(Boolean).join(" · ");
    const conv = c.pagamento === "Convênio" ? [financas?.tabelas?.find(x => x.id === c.convenio_id)?.nome || "Convênio",
      c.convenio_carteirinha ? "cart. " + c.convenio_carteirinha : "", c.convenio_validade ? "válida até " + dataBR(c.convenio_validade) : ""].filter(Boolean).join(" · ")
      : c.pagamento;
    const _elGeral = prCorpo(`<div class="pr-geral">
      <div class="bloco pr-destaque"><h4><span>Dados do paciente</span><button onclick="abrirForm('${c.id}')">Editar</button></h4>
        ${dado(c.nome_social ? "Nome social" : "Nome", nomeCid(c))}${c.nome_social ? dado("Nome civil", c.nome) : ""}
        ${dado("Telefone", c.telefone ? fmtTel(c.telefone) : "")}${dado("Outro telefone", c.telefone2 ? fmtTel(c.telefone2) : "")}
        ${dado("E-mail", c.email)}
        ${dado("Nascimento", c.data_nascimento ? dataBR(c.data_nascimento) + " · " + idade(c.data_nascimento) : "")}
        ${dado("Sexo", c.sexo)}${dado("Raça/cor", c.raca_cor)}
        ${dado("CPF", c.cpf ? fmtCPF(c.cpf) : "")}${dado("Cartão SUS", c.cns)}
        ${dado("Nacionalidade", c.nacionalidade)}${dado("Município de nascimento", c.municipio_nascimento)}
        ${dado("Mãe", c.nome_mae || (c.mae_desconhecida ? "Desconhecida" : ""))}${dado("Pai", c.nome_pai || (c.pai_desconhecido ? "Desconhecido" : ""))}
        ${dado("Endereço", endCompleto)}${dado("Atendimento", conv)}${dado("Observações", c.observacoes)}</div>
      <div class="fr-grade">
        <div id="pr_lembretes"></div>
        <div class="bloco"><h4><span>${titQtd("Próximas consultas", (prox.data || []).length)}</span></h4>
          ${(prox.data || []).length ? prox.data.map(a => `<div class="linha"><div class="grow"><b>${dataBR(a.data)} · ${horaHM(a.hora)}</b>
            <small>${esc([a.tipo, nomeColega(a.profissional_id)].filter(Boolean).join(" · "))}</small></div>
            <span class="st ${classeStatus(a.status)}">${esc(rotuloAg(a.status))}</span></div>`).join("") : '<div class="nada">Nenhuma consulta marcada.</div>'}</div>
        <div class="bloco"><h4><span>${titQtd("Alergias", saude.alergias.length)}</span><button onclick="addAlergia()">+ Adicionar</button></h4>
          ${saude.alergias.length ? saude.alergias.map(a => linha(`<b>${esc(a.substancia)}</b>
            <small>${esc(a.categoria)} · criticidade ${esc(a.criticidade.toLowerCase())}${a.reacao ? " · " + esc(a.reacao) : ""}</small>`, "alergia", a.id)).join("")
            : '<div class="nada">Nenhuma registrada.</div>'}</div>
        <div class="bloco"><h4><span>${titQtd("Problemas e condições", saude.problemas.length)}</span><button onclick="addProblema()">+ Adicionar</button></h4>
          ${saude.problemas.length ? saude.problemas.map(p => linha(`<b>${p.atencao ? "● " : ""}${esc(p.descricao)}</b>
            <small>${esc(p.situacao)}${p.codigo ? " · " + esc(p.codigo) : ""}${p.inicio ? " · desde " + dataBR(p.inicio) : ""}</small>`, "problema", p.id)).join("")
            : '<div class="nada">Nenhum registrado.</div>'}</div>
        <div class="bloco"><h4><span>${titQtd("Medicamentos em uso", saude.meds.length)}</span><button onclick="addMedicamento()">+ Adicionar</button></h4>
          ${saude.meds.length ? saude.meds.map(m => linha(`<b>${m.atencao ? "● " : ""}${esc(m.nome)}</b>
            ${m.posologia ? `<small>${esc(m.posologia)}</small>` : ""}`, "medicamento", m.id)).join("")
            : '<div class="nada">Nenhum registrado.</div>'}</div>
        ${pode("prontuario") ? `<div class="bloco"><h4><span>${titQtd("Receitas", rxs.length)}</span><button id="pr_rx_nova">+ Prescrever</button></h4>
          ${rxs.length ? rxs.map(r => `<div class="linha doc-linha" data-rx="${r.id}" style="cursor:pointer"><div class="grow">
            <b>${new Date(r.criado_em).toLocaleDateString("pt-BR")}${nomeColega(r.profissional_id) ? " · " + esc(nomeColega(r.profissional_id)) : ""}</b>
            <small>${esc((r.itens || []).map(i => i.nome).join(" · "))}</small></div>
            <button class="sec mini" data-rx="${r.id}">Imprimir</button></div>`).join("")
            : rxR.error ? `<div class="nada">Erro: ${esc(rxR.error.message)}</div>` : '<div class="nada">Nenhuma registrada.</div>'}</div>` : ""}
        ${pode("prontuario") && ult ? `<div class="bloco"><h4><span>Últimos sinais vitais</span></h4><div class="vitais">
            ${v("Pressão", ult.pa_sistolica ? ult.pa_sistolica + "/" + ult.pa_diastolica : null)}${v("Freq. card.", ult.freq_cardiaca, "bpm")}
            ${v("Temp.", ult.temperatura != null ? String(ult.temperatura).replace(".", ",") : null, "°C")}${v("Saturação", ult.saturacao, "%")}
            ${v("Glicemia", ult.glicemia, "mg/dL")}${v("IMC", imc)}</div>
          <div class="nada" style="margin-top:6px">Aferido em ${quando(ult.realizada_em)}</div></div>` : ""}
      </div></div>`);
    _elGeral?.querySelectorAll(".x").forEach(b => b.onclick = () => removerItem(b.dataset.tipo, b.dataset.id));
    // receitas: clicar reimprime; "+ Prescrever" emite receita avulsa (sem atendimento ativo)
    _elGeral?.querySelectorAll("[data-rx]").forEach(el => el.onclick = e => {
      e.stopPropagation(); const r = rxs.find(x => x.id === el.dataset.rx); if (r) imprimirReceita(r); });
    if ($("pr_rx_nova")) $("pr_rx_nova").onclick = () => novaReceita({ id: null, cidadao_id: c.id }, c,
      () => ({ alergias: saude.alergias, problemas: saude.problemas, meds: saude.meds, gestante: false }),
      () => { if (prontuarioId === c.id && prontuarioAba === "geral") prGeral(c, saude); });
    renderLembretesPront(c.id);
  }

  // Odontograma (editável a qualquer momento, mesmo sem atendimento ativo)
  async function prOdonto(c){
    prCorpo(`<div class="bloco doc-bloco"><h4><span>Odontograma</span>${pode("financeiro") ? `<button id="fr_plano">Plano e orçamento</button>` : ""}</h4><div id="fr_odo"></div></div>`);
    montarOdontograma($("fr_odo"), c.id, { editavel: true, resumo: true, dataNasc: c.data_nascimento });
    if ($("fr_plano")) $("fr_plano").onclick = () => abrirPlanoPaciente(c.id, () => { abrirAba("cidadaos", false); abrirProntuario(c.id, "odonto"); });
  }

  // Atendimentos e escutas, do mais novo para o mais antigo
  async function prAtendimentos(c){
    const [esc_, ate] = await Promise.all([
      sb.from("escutas_iniciais").select("*, profissionais(nome)").eq("cidadao_id", c.id).order("realizada_em", { ascending: false }).limit(30),
      sb.from("atendimentos").select("id, inicio, fim, tipo_atendimento, tipo_consulta, avaliacao, plano, conduta, condutas, profissionais(nome)")
        .eq("cidadao_id", c.id).eq("status", "Finalizado").order("inicio", { ascending: false }).limit(30)
    ]);
    if (prontuarioId !== c.id) return;
    const erro = esc_.error || ate.error; if (erro) return prCorpo(`<div class="vazio">Erro: ${esc(erro.message)}</div>`);
    const hist = [
      ...esc_.data.map(e => ({ t: e.realizada_em, titulo: "Escuta inicial · " + e.motivo, risco: e.risco,
        sub: `Risco ${e.risco} · ${e.desfecho}${e.profissionais ? " · " + e.profissionais.nome : ""}${e.descricao ? " · " + e.descricao : ""}` })),
      ...ate.data.map(a => ({ t: a.fim || a.inicio, titulo: "Atendimento odontológico · " + (a.tipo_consulta || a.tipo_atendimento),
        sub: [a.avaliacao ? "A: " + a.avaliacao : "", a.plano ? "P: " + a.plano : "", condutasDe(a).join(", "), a.profissionais?.nome || ""].filter(Boolean).join(" · ") }))
    ].sort((x, y) => y.t.localeCompare(x.t));
    prCorpo(`<div class="bloco doc-bloco"><h4><span>${titQtd("Atendimentos", hist.length)}</span></h4>${hist.length ? hist.map(h => `<div class="linha">
        ${h.risco ? `<span class="risco r-${h.risco.replace(/\s+/g, "-")}" style="width:10px;height:10px;padding:0"></span>` : ""}
        <div class="grow"><b>${esc(h.titulo)}</b><small>${quando(h.t)} · ${esc(h.sub)}</small></div></div>`).join("")
      : '<div class="nada">Nenhum atendimento registrado.</div>'}</div>`);
  }

  // Receitas, atestados, exames e encaminhamentos (reimprimir / remover)
  async function prDocumentos(c){
    const [rx, dc] = await Promise.all([
      sb.from("prescricoes").select("*").eq("cidadao_id", c.id).order("criado_em", { ascending: false }).limit(50),
      sb.from("documentos_clinicos").select("*").eq("cidadao_id", c.id).order("criado_em", { ascending: false }).limit(50)
    ]);
    if (prontuarioId !== c.id) return;
    const erro = rx.error || dc.error; if (erro) return prCorpo(`<div class="vazio">Erro: ${esc(erro.message)}</div>`);
    // listas longas (itens da receita, exames) mostram só os 3 primeiros + "+N"
    const curto = arr => { const l = (arr || []).filter(Boolean); return l.length > 3 ? l.slice(0, 3).join(" · ") + ` · +${l.length - 3}` : l.join(" · "); };
    const resumo = d => d.tipo === "Exame" ? curto(d.dados?.itens)
      : d.tipo === "Atestado" ? curto([d.dados?.modelo, d.dados?.dias ? d.dados.dias + " dia(s)" : ""])
      : curto([d.dados?.destino, d.dados?.prioridade]);
    const lista = [...rx.data.map(r => ({ k: "rx", d: r, t: r.criado_em, tit: "Receita", sub: curto((r.itens || []).map(i => i.nome)) })),
                   ...dc.data.map(d => ({ k: "doc", d, t: d.criado_em, tit: d.tipo === "Exame" ? "Pedido de exame" : d.tipo, sub: resumo(d) }))].sort((x, y) => y.t.localeCompare(x.t));
    const el = prCorpo(`<div class="bloco doc-bloco"><h4><span>Documentos emitidos${lista.length ? ` · ${lista.length}` : ""}</span>
        <button id="btn_add_doc">+ Adicionar documento</button></h4>
      ${lista.length ? lista.map((x, i) => `<div class="linha doc-linha" data-pdoc="${i}"><div class="grow"><b>${esc(x.tit)}</b>
        <small>${new Date(x.t).toLocaleDateString("pt-BR")}${nomeColega(x.d.profissional_id) ? " · " + esc(nomeColega(x.d.profissional_id)) : ""}${x.sub ? " · " + esc(x.sub) : ""}</small></div>
        <div class="doc-acoes"><button class="sec mini doc-print" data-pdoc="${i}">Imprimir</button>
        ${x.k === "doc" ? `<button class="sec mini doc-rem" data-rem="${i}" title="Remover documento">×</button>` : ""}</div></div>`).join("") : '<div class="nada">Nenhum documento emitido.</div>'}</div>`);
    // clicar na linha ou no botão Imprimir → reimprimir
    const abrirDoc = i => { const x = lista[i]; x.k === "rx" ? imprimirReceita(x.d) : imprimirDocumento(x.d); };
    el?.querySelectorAll(".doc-linha").forEach(row => row.onclick = e => {
      if (e.target.closest(".doc-rem")) return;
      abrirDoc(+row.dataset.pdoc);
    });
    el?.querySelectorAll(".doc-print").forEach(b => b.onclick = e => { e.stopPropagation(); abrirDoc(+b.dataset.pdoc); });
    // remover documento
    el?.querySelectorAll(".doc-rem").forEach(b => b.onclick = async e => {
      e.stopPropagation();
      const x = lista[+b.dataset.rem];
      if (x.k !== "doc") return;
      if (!await confirmar("Remover este documento? A ação não pode ser desfeita.")) return;
      b.disabled = true;
      const { data: apagados, error } = await sb.from("documentos_clinicos").delete().eq("id", x.d.id).select("id");
      if (error){ b.disabled = false; return aviso("Erro ao remover: " + error.message); }
      if (!apagados || !apagados.length){ b.disabled = false; return aviso("Não foi possível remover: sem permissão. Rode o modulo24_apagar_documentos.sql no Supabase."); }
      if (prontuarioId === c.id && prontuarioAba === "docs") prDocumentos(c);
    });
    $("btn_add_doc")?.addEventListener("click", () => adicionarDocumentoAvulso(c));
  }

  // ---- Adicionar documento avulso (sem atendimento ativo) ----
  function adicionarDocumentoAvulso(c){
    // Etapa 1: escolher o tipo
    abrirModal(`<h3>Adicionar documento</h3><div class="sub">${esc(nomeCid(c))}</div>
      <div class="seg doc-tipos" id="avul_tipo">
        <button data-t="Atestado" class="on">Atestado</button>
        <button data-t="Exame">Pedido de exame</button>
        <button data-t="Encaminhamento">Encaminhamento</button>
      </div>
      <div id="avul_corpo"></div>
      <div id="avul_msg" class="msg"></div>
      <div class="acoes">
        <button class="sec" onclick="fecharModal()">Cancelar</button>
        <button class="verde" id="avul_ok">Emitir</button>
      </div>`, true);
    $("modal").classList.add("doc-m");

    let tipoSel = "Atestado";
    // Listas reutilizadas dos modais de atendimento
    const examesGrupos = typeof EXAMES !== "undefined" ? EXAMES : {};
    const destinosGrupos = typeof DESTINOS !== "undefined" ? DESTINOS : {};
    const motivosEnc = typeof MOTIVOS_ENC !== "undefined" ? MOTIVOS_ENC : [];
    // seção com título no padrão do app
    const secao = (titulo, html, extra = "") => `<div class="doc-sec"><h5><span>${titulo}</span>${extra}</h5>${html}</div>`;
    // botões rápidos: mostra os 4 primeiros e esconde o resto atrás de "+ N mais"
    const rapidosCurtos = (itens, attr, rotulo = t => t) => `<div class="rapidos">${itens.map((t, i) =>
      `<button type="button" ${attr}="${esc(t)}" class="${i >= 4 ? "doc-extra doc-oc" : ""}">${esc(rotulo(t))}</button>`).join("")}${itens.length > 4
      ? `<button type="button" class="doc-mais" data-n="${itens.length - 4}">+ ${itens.length - 4} mais</button>` : ""}</div>`;
    const ligarMais = raiz => raiz.querySelectorAll(".doc-mais").forEach(b => b.onclick = () => {
      const aberto = b.classList.toggle("on");
      b.parentElement.querySelectorAll(".doc-extra").forEach(x => x.classList.toggle("doc-oc", !aberto && !x.classList.contains("on")));
      b.textContent = aberto ? "Mostrar menos" : `+ ${b.dataset.n} mais`;
    });

    function renderCampos(){
      const corpo = $("avul_corpo");
      if (tipoSel === "Atestado"){
        const agora = new Date(), hm = d => d.toTimeString().slice(0,5);
        corpo.innerHTML = secao("Modelo", `
          <div class="seg doc-tipos" id="avul_at_mod">
            <button data-m="Comparecimento" class="on">Comparecimento</button>
            <button data-m="Afastamento">Afastamento</button>
            <button data-m="Acompanhante">Acompanhante</button>
          </div>`) + secao("Dados do atestado", `
          <div class="doc-campos">
            <div><label>Data</label><input type="date" id="avul_data" value="${hojeISO()}"></div>
            <div class="avul-so-comp"><label>Das</label><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" id="avul_h1" value="${hm(agora)}"></div>
            <div class="avul-so-comp"><label>Às</label><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" id="avul_h2" value="${hm(agora)}"></div>
            <div class="avul-so-afast" style="display:none"><label class="obrig">Dias de afastamento</label><input type="number" id="avul_dias" min="1" max="30" value="1"></div>
          </div>
          <div class="avul-so-acomp" style="display:none"><label class="obrig">Nome do acompanhante</label><input id="avul_acomp"></div>
          <div class="doc-cid">
            <label class="chk"><input type="checkbox" id="avul_cidok"${c.autoriza_cid ? " checked" : ""}> Incluir diagnóstico (CID)</label>
            <input id="avul_cid" placeholder="Ex.: K04.7" value="${esc(c.cid_principal || "")}" style="display:${c.autoriza_cid ? "" : "none"}">
          </div>`) + secao("Prévia do texto", `<div id="avul_prev" class="doc-prev"></div>`);
        ligarHora30($("avul_h1")); ligarHora30($("avul_h2"));
        let modelo = "Comparecimento";
        const doc = () => [c.cpf ? "CPF " + fmtCPF(c.cpf) : "", c.cns ? "CNS " + c.cns : ""].filter(Boolean).join(", ");
        const texto = () => {
          const nome = nomeCid(c), d = dataBR($("avul_data").value), id = doc() ? `, ${doc()},` : "";
          const cid = $("avul_cidok")?.checked && $("avul_cid")?.value.trim() ? ` CID: ${$("avul_cid").value.trim()}.` : "";
          if (modelo === "Comparecimento") return `Atesto, para os devidos fins, que ${nome}${id} esteve sob atendimento odontológico nesta unidade no dia ${d}, no período das ${$("avul_h1").value} às ${$("avul_h2").value}.${cid}`;
          if (modelo === "Afastamento"){ const n = +$("avul_dias")?.value || 1;
            return `Atesto, para os devidos fins, que ${nome}${id} foi atendido(a) nesta unidade no dia ${d} e necessita de ${n} (${["","um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","catorze","quinze"][n] || n}) dia${n > 1 ? "s" : ""} de afastamento de suas atividades a partir desta data, por motivo de tratamento odontológico.${cid}`; }
          return `Atesto, para os devidos fins, que ${$("avul_acomp")?.value.trim() || "________"} esteve nesta unidade no dia ${d}, no período das ${$("avul_h1").value} às ${$("avul_h2").value}, acompanhando ${nome} em atendimento odontológico.`;
        };
        const atualiza = () => {
          corpo.querySelectorAll(".avul-so-comp").forEach(e => e.style.display = modelo !== "Afastamento" ? "" : "none");
          corpo.querySelector(".avul-so-afast").style.display = modelo === "Afastamento" ? "" : "none";
          corpo.querySelector(".avul-so-acomp").style.display = modelo === "Acompanhante" ? "" : "none";
          if ($("avul_cid")) $("avul_cid").style.display = $("avul_cidok")?.checked ? "" : "none";
          if ($("avul_prev")) $("avul_prev").textContent = texto();
        };
        $("avul_at_mod").querySelectorAll("button").forEach(b => b.onclick = () => {
          modelo = b.dataset.m;
          $("avul_at_mod").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
          atualiza();
        });
        corpo.querySelectorAll("input").forEach(i => i.addEventListener("input", atualiza));
        $("avul_cidok").onchange = atualiza;
        atualiza();
        $("avul_ok").onclick = () => {
          const m = t => { $("avul_msg").className = "msg erro"; $("avul_msg").textContent = t; };
          if (modelo === "Acompanhante" && !$("avul_acomp")?.value.trim()) return m("Informe o nome do acompanhante.");
          if (modelo === "Afastamento" && !(+$("avul_dias")?.value >= 1)) return m("Informe os dias de afastamento.");
          $("avul_ok").disabled = true;
          emitirDocumentoAvulso(c, "Atestado", { modelo, data: $("avul_data").value,
            dias: modelo === "Afastamento" ? +$("avul_dias").value : null,
            cid: $("avul_cidok")?.checked ? $("avul_cid")?.value.trim() || null : null,
            texto: texto() }).then(ok => { if (!ok) $("avul_ok").disabled = false; });
        };

      } else if (tipoSel === "Exame"){
        let sel = [];
        corpo.innerHTML = `<div class="doc-ex-grupos">${Object.entries(examesGrupos).map(([g, l]) => secao(g, rapidosCurtos(l, "data-ex"))).join("")}</div>`
          + secao("Outro exame", `<div class="doc-linha-add"><input id="avul_ex_outro" placeholder="Digite o nome do exame"><button type="button" class="sec" id="avul_ex_add">Adicionar</button></div>`)
          + secao("Selecionados", `<div id="avul_ex_sel" class="doc-sel"></div>`)
          + secao("Detalhes do pedido", `
          <div class="doc-campos">
            <div><label>Dente(s) / região</label><input id="avul_ex_dentes" placeholder="Ex.: 36 e 37 (radiografias)"></div>
            <div class="doc-urg"><label class="chk"><input type="checkbox" id="avul_ex_urg"> Urgente</label></div>
          </div>
          <label class="obrig">Indicação clínica</label><textarea id="avul_ex_ind" rows="2" placeholder="Por que está pedindo o exame"></textarea>`);
        const mostra = () => {
          $("avul_ex_sel").innerHTML = sel.length ? sel.map((x, i) => `<span class="doc-chip">${esc(x)}<button type="button" data-tira="${i}" title="Tirar">×</button></span>`).join("")
            : '<span class="nada">Nenhum exame selecionado.</span>';
          $("avul_ex_sel").querySelectorAll("[data-tira]").forEach(b => b.onclick = () => { sel.splice(+b.dataset.tira, 1); mostra(); });
          corpo.querySelectorAll("[data-ex]").forEach(b => {
            const on = sel.includes(b.dataset.ex); b.classList.toggle("on", on);
            if (on) b.classList.remove("doc-oc");   // selecionado nunca fica escondido
          });
        };
        corpo.querySelectorAll("[data-ex]").forEach(b => b.onclick = () => {
          sel = sel.includes(b.dataset.ex) ? sel.filter(x => x !== b.dataset.ex) : [...sel, b.dataset.ex]; mostra();
        });
        ligarMais(corpo);
        const addOutro = () => { const v = $("avul_ex_outro").value.trim(); if (v && !sel.includes(v)) sel.push(v); $("avul_ex_outro").value = ""; mostra(); };
        $("avul_ex_add").onclick = addOutro;
        $("avul_ex_outro").onkeydown = e => { if (e.key === "Enter"){ e.preventDefault(); addOutro(); } };
        mostra();
        $("avul_ok").onclick = () => {
          const m = t => { $("avul_msg").className = "msg erro"; $("avul_msg").textContent = t; };
          if (!sel.length) return m("Escolha pelo menos um exame.");
          if (!$("avul_ex_ind").value.trim()) return m("Escreva a indicação clínica.");
          $("avul_ok").disabled = true;
          emitirDocumentoAvulso(c, "Exame", { itens: sel,
            dentes: $("avul_ex_dentes").value.trim() || null,
            indicacao: $("avul_ex_ind").value.trim(),
            urgente: $("avul_ex_urg").checked }).then(ok => { if (!ok) $("avul_ok").disabled = false; });
        };

      } else { // Encaminhamento
        corpo.innerHTML = secao("Destino", `
          <div class="doc-campos">
            <div><label class="obrig">Para onde</label>
              <select id="avul_en_dest"><option value=""></option>${Object.entries(destinosGrupos).map(([g, l]) => `<optgroup label="${g}">${l.map(d => `<option>${d}</option>`).join("")}</optgroup>`).join("")}</select></div>
            <div><label>Prioridade</label>
              <div class="seg doc-tipos" id="avul_en_pri">
                <button data-p="Eletivo" class="on">Eletivo</button>
                <button data-p="Prioritário">Prioritário</button>
                <button data-p="Urgência">Urgência</button>
              </div></div>
          </div>`) + secao("Motivo <i class=\"doc-obrig\">*</i>", `
          ${rapidosCurtos(motivosEnc, "data-mot", t => t.replace(/ — dente $/, ""))}
          <textarea id="avul_en_mot" rows="2" placeholder="Toque num motivo acima ou escreva" style="margin-top:8px"></textarea>`)
          + secao("Resumo clínico", `<textarea id="avul_en_hist" rows="3" placeholder="Histórico, achados e o que já foi feito"></textarea>`);
        ligarMais(corpo);
        let prioridade = "Eletivo";
        $("avul_en_pri").querySelectorAll("button").forEach(b => b.onclick = () => {
          prioridade = b.dataset.p;
          $("avul_en_pri").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
        });
        corpo.querySelectorAll("[data-mot]").forEach(b => b.onclick = () => {
          const t = $("avul_en_mot"); t.value = t.value.trim() ? t.value.trim() + "; " + b.dataset.mot : b.dataset.mot; t.focus();
        });
        $("avul_ok").onclick = () => {
          const m = t => { $("avul_msg").className = "msg erro"; $("avul_msg").textContent = t; };
          if (!$("avul_en_dest").value) return m("Escolha para onde está encaminhando.");
          if (!$("avul_en_mot").value.trim()) return m("Escreva o motivo do encaminhamento.");
          $("avul_ok").disabled = true;
          emitirDocumentoAvulso(c, "Encaminhamento", { destino: $("avul_en_dest").value, prioridade,
            motivo: $("avul_en_mot").value.trim(),
            resumo: $("avul_en_hist").value.trim() }).then(ok => { if (!ok) $("avul_ok").disabled = false; });
        };
      }
    }

    $("avul_tipo").querySelectorAll("button").forEach(b => b.onclick = () => {
      tipoSel = b.dataset.t;
      $("avul_tipo").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
      renderCampos();
    });
    renderCampos();
  }

  async function emitirDocumentoAvulso(c, tipo, dados){
    const msgEl = $("avul_msg");
    const { data, error } = await sb.from("documentos_clinicos").insert({
      unidade_id: unidade.id, cidadao_id: c.id, atendimento_id: null, tipo, dados
    }).select().single();
    if (error){ if (msgEl){ msgEl.className = "msg erro"; msgEl.textContent = "Erro: " + error.message; } return false; }
    fecharModal();
    imprimirDocumento(data);
    if (prontuarioId === c.id && prontuarioAba === "docs") prDocumentos(c);
    return true;
  }

  // ---- Aba Exames ----
  async function prExames(c){
    const { data, error } = await sb.from("exames_clinicos")
      .select("id, titulo, tipo, realizada_em, criado_em, profissional_id, resultado, descricao, arquivo_url, arquivo_nome, arquivo_path")
      .eq("cidadao_id", c.id)
      .order("realizada_em", { ascending: false }).limit(100);
    if (prontuarioId !== c.id) return;
    if (error) return prCorpo(`<div class="vazio">Erro: ${esc(error.message)}</div>`);
    const el = prCorpo(`<div class="bloco doc-bloco"><h4><span>${titQtd("Exames", data.length)}</span>
        <button id="btn_add_ex">+ Adicionar exame</button></h4>${data.length ? data.map((x, i) => `<div class="linha ex-linha" data-ex="${i}" style="cursor:pointer">
          <div class="grow">
            <b>${esc(x.titulo || x.tipo || "Exame")}${x.arquivo_nome ? ' <span class="tag">PDF</span>' : ""}</b>
            <small>${new Date(x.realizada_em || x.criado_em).toLocaleDateString("pt-BR")}
              ${nomeColega(x.profissional_id) ? " · " + esc(nomeColega(x.profissional_id)) : ""}
              ${x.tipo ? " · " + esc(x.tipo) : ""}
              ${x.resultado ? " · " + esc(x.resultado.slice(0, 60)) + (x.resultado.length > 60 ? "…" : "") : ""}
            </small></div>
          <button class="sec mini ex-rem" data-rem="${i}" title="Remover exame">×</button>
          ${x.arquivo_url ? `<a class="sec mini" style="padding:6px 10px;font-size:11px;border-radius:10px;border:1px solid var(--borda);color:var(--azul);text-decoration:none" href="${esc(x.arquivo_url)}" target="_blank" onclick="event.stopPropagation()">Abrir</a>` : ""}
        </div>`).join("") : '<div class="nada">Nenhum exame registrado.</div>'}</div>`);

    el?.querySelectorAll(".ex-linha").forEach(row => row.onclick = e => {
      if (e.target.closest(".ex-rem") || e.target.tagName === "A") return;
      abrirExame(data[+row.dataset.ex], c);
    });
    el?.querySelectorAll(".ex-rem").forEach(b => b.onclick = async e => {
      e.stopPropagation();
      const x = data[+b.dataset.rem];
      if (!await confirmar("Remover este exame? A ação não pode ser desfeita.")) return;
      b.disabled = true;
      const { data: apagados, error: er } = await sb.from("exames_clinicos").delete().eq("id", x.id).select("id");
      if (er){ b.disabled = false; return aviso("Erro ao remover: " + er.message); }
      if (!apagados || !apagados.length){ b.disabled = false; return aviso("Não foi possível remover: sem permissão. Rode o modulo24_apagar_documentos.sql no Supabase."); }
      if (prontuarioId === c.id && prontuarioAba === "exames") prExames(c);
    });
    $("btn_add_ex")?.addEventListener("click", () => adicionarExameAvulso(c));
  }

  function abrirExame(x, c){
    abrirModal(`<h3>${esc(x.titulo || x.tipo || "Exame")}</h3>
      <div class="sub">${new Date(x.realizada_em || x.criado_em).toLocaleDateString("pt-BR")}
        ${nomeColega(x.profissional_id) ? " · " + esc(nomeColega(x.profissional_id)) : ""}</div>
      ${x.tipo ? `<div style="margin-top:8px"><b>Tipo:</b> ${esc(x.tipo)}</div>` : ""}
      ${x.descricao ? `<div style="margin-top:8px"><b>Descrição / solicitação:</b><br>${esc(x.descricao)}</div>` : ""}
      ${x.resultado ? `<div style="margin-top:8px"><b>Resultado / laudo:</b><br><pre style="white-space:pre-wrap;font-family:inherit;margin:4px 0">${esc(x.resultado)}</pre></div>` : ""}
      ${x.arquivo_url ? `<div style="margin-top:12px"><a href="${esc(x.arquivo_url)}" target="_blank" class="sec" style="padding:8px 14px;border-radius:10px;border:1px solid var(--borda);color:var(--azul);text-decoration:none;display:inline-block">Abrir arquivo</a></div>` : ""}
      <div class="acoes">${exameVisualizavel(x) ? `<button id="ex_ver">Visualizar</button>` : ""}${x.arquivo_nome ? `<button class="sec" id="ex_abrir_pdf">Abrir PDF</button>` : ""}<button class="sec" onclick="fecharModal()">Fechar</button></div>`, true);
    if ($("ex_ver")) $("ex_ver").onclick = () => verExame(x);
    if ($("ex_abrir_pdf")) $("ex_abrir_pdf").onclick = () => abrirPdfExame(x);
  }

  // Lê o texto das primeiras páginas de um PDF (biblioteca pdf.js, carregada só na primeira vez)
  let pdfjsPronto = null;
  function carregarPdfJs(){
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!pdfjsPronto) pdfjsPronto = new Promise((ok, falha) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; ok(window.pdfjsLib); };
      s.onerror = falha; document.head.appendChild(s);
    });
    return pdfjsPronto;
  }
  async function lerTextoPdf(arq){
    const lib = await carregarPdfJs();
    const pdf = await lib.getDocument({ data: await arq.arrayBuffer() }).promise;
    let texto = "";
    for (let p = 1; p <= Math.min(pdf.numPages, 5); p++){
      const pag = await pdf.getPage(p);
      const itens = (await pag.getTextContent()).items.map(i => i.str);
      texto += itens.join(" ").replace(/\s+/g, " ").trim() + "\n";
    }
    return texto.trim();
  }
  // Link temporário do PDF do exame (arquivo no Storage ou registro antigo guardado no banco)
  async function urlArquivoExame(x){
    if (x.arquivo_path){
      const { data, error } = await sb.storage.from("exames").createSignedUrl(x.arquivo_path, 300);
      return error ? null : data.signedUrl;
    }
    if (x.arquivo_pdf_legado){   // registros antigos, guardados no banco
      const bytes = Uint8Array.from(atob(x.arquivo_pdf_legado), ch => ch.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    }
    return null;
  }
  // Abre o PDF do exame numa nova aba
  // A aba é aberta antes da espera (evita bloqueio de pop-up) e recebe o link temporário do arquivo
  async function abrirPdfExame(x){
    const aba = window.open("", "_blank");
    const url = await urlArquivoExame(x);
    if (!url){ if (aba) aba.close(); return aviso("Não consegui abrir o PDF."); }
    if (aba) aba.location = url; else window.open(url, "_blank");
  }

  // Exame no visualizador do próprio app (PDF desenhado página a página, ou link de imagem)
  const EXT_IMAGEM = /\.(png|jpe?g|webp|gif|bmp)(\?|#|$)/i;
  const exameVisualizavel = x => !!x.arquivo_nome || (!!x.arquivo_url && EXT_IMAGEM.test(x.arquivo_url));
  async function verExame(x){
    const nome = x.titulo || x.tipo || "Exame";
    if (!x.arquivo_nome && x.arquivo_url && EXT_IMAGEM.test(x.arquivo_url))
      return abrirVisualizador([{ titulo: "", carregar: () => carregarImagem(x.arquivo_url) }], 0, nome);
    aviso("Abrindo o exame...");
    try {
      const url = await urlArquivoExame(x);
      if (!url) throw new Error("sem arquivo");
      const pdf = await (await carregarPdfJs()).getDocument({ url }).promise;
      const n = pdf.numPages;
      abrirVisualizador(Array.from({ length: n }, (_, k) => ({ titulo: n > 1 ? `Página ${k + 1} de ${n}` : "",
        carregar: () => paginaPdfEmCanvas(pdf, k + 1) })), 0, nome);
    } catch(e){ aviso("Não consegui abrir o exame para visualizar."); }
  }
  // Uma página do PDF em alta resolução (para continuar nítida com zoom)
  async function paginaPdfEmCanvas(pdf, n){
    const pag = await pdf.getPage(n);
    const v1 = pag.getViewport({ scale: 1 });
    const vp = pag.getViewport({ scale: Math.min(4, 2200 / Math.max(v1.width, v1.height)) });
    const cv = document.createElement("canvas");
    cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    await pag.render({ canvasContext: ctx, viewport: vp }).promise;
    return cv;
  }

  // Fotos do paciente no visualizador, começando pela foto aberta (as demais carregam ao passar)
  function verFotosPaciente(f, id, imagemAtual){
    const lista = fotosLista.some(x => String(x.id) === String(id)) ? fotosLista : [{ ...f, id }];
    const inicio = lista.findIndex(x => String(x.id) === String(id));
    abrirVisualizador(lista.map(x => ({
      titulo: `${x.descricao || "Sem descrição"} · ${new Date(x.criado_em).toLocaleDateString("pt-BR")}`,
      carregar: async () => {
        if (String(x.id) === String(id) && imagemAtual) return carregarImagem(imagemAtual);
        const { data, error } = await sb.from("fotos_cidadao").select("imagem").eq("id", x.id).single();
        if (error) throw error;
        return carregarImagem(data.imagem);
      }
    })), Math.max(0, inicio), "Fotos do paciente");
  }

  // ================= VISUALIZADOR DE IMAGENS E EXAMES =================
  // Tela cheia: zoom (roda do mouse, pinça, toque duplo, botões), arrastar e trocar de imagem/página.
  // itens: [{ titulo, carregar: async () => <img> ou <canvas> }]
  // Opcional: controle por gestos das mãos pela câmera (ver GESTOS abaixo).
  const SVG_V = p => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICV = {
    fechar: SVG_V('<path d="M6 6l12 12M18 6L6 18"/>'),
    ant: SVG_V('<path d="M15 5l-7 7 7 7"/>'),
    prox: SVG_V('<path d="M9 5l7 7-7 7"/>'),
    menos: SVG_V('<path d="M5 12h14"/>'),
    mais: SVG_V('<path d="M12 5v14M5 12h14"/>'),
    mao: SVG_V('<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.6a6 6 0 0 1-4.8-2.4l-2.2-3a1.5 1.5 0 0 1 2.4-1.8L8 15.5"/>')
  };
  let visor = null;

  function abrirVisualizador(itens, inicio = 0, titulo = ""){
    if (!itens?.length) return;
    fecharVisualizador();
    const varios = itens.length > 1;
    const el = document.createElement("div");
    el.className = "visor"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.innerHTML = `<div class="visor-topo">
        <div class="visor-tit"><b>${esc(titulo)}</b><span></span></div>
        <button class="visor-bt visor-gestos" data-v="gestos1" title="Gestos com uma mão só: mão aberta solta, punho move, pinça subindo / descendo dá zoom, pela câmera">${ICV.mao}<span>1 mão</span></button>
        <button class="visor-bt visor-gestos" data-v="gestos2" title="Gestos com as duas mãos (palmas juntas afastando para zoom), pela câmera">${ICV.mao}<span>2 mãos</span></button>
        <button class="visor-bt" data-v="fechar" title="Fechar (Esc)" aria-label="Fechar">${ICV.fechar}</button>
      </div>
      <div class="visor-palco"><div class="visor-cont"></div><div class="visor-msg">Carregando...</div>
        <div class="visor-anel oculto"><i></i><span></span></div></div>
      <div class="visor-base">
        ${varios ? `<button class="visor-bt" data-v="ant" aria-label="Anterior">${ICV.ant}</button>` : ""}
        <button class="visor-bt" data-v="menos" aria-label="Diminuir zoom">${ICV.menos}</button>
        <button class="visor-bt visor-pct" data-v="ajustar" title="Ajustar à tela">100%</button>
        <button class="visor-bt" data-v="mais" aria-label="Aumentar zoom">${ICV.mais}</button>
        ${varios ? `<button class="visor-bt" data-v="prox" aria-label="Próxima">${ICV.prox}</button><span class="visor-n"></span>` : ""}
      </div>
      <div class="visor-cam oculto"><div class="visor-cam-vid"><video playsinline muted></video><canvas></canvas></div>
        <div class="visor-cam-st"></div></div>`;
    document.body.appendChild(el);
    const v = visor = { el, itens, i: -1, s: 1, x: 0, y: 0, cache: new Map(), g: null, antes: document.activeElement,
      palco: el.querySelector(".visor-palco"), cont: el.querySelector(".visor-cont"), msg: el.querySelector(".visor-msg") };
    el.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
      const a = b.dataset.v;
      if (a === "fechar") fecharVisualizador();
      else if (a === "ant") visorIr(-1);
      else if (a === "prox") visorIr(1);
      else if (a === "mais") visorZoom(v.s * 1.4);
      else if (a === "menos") visorZoom(v.s / 1.4);
      else if (a === "ajustar") visorAplicar(1, 0, 0);
      else if (a === "gestos1" || a === "gestos2") alternarGestos(a === "gestos1" ? 1 : 2);
    });
    v.tecla = e => {
      if (visor !== v || document.querySelector(".fundo-conf")) return;
      const k = e.key;
      if (k === "Escape") fecharVisualizador();
      else if (k === "ArrowLeft") visorIr(-1);
      else if (k === "ArrowRight") visorIr(1);
      else if (k === "+" || k === "=") visorZoom(v.s * 1.25);
      else if (k === "-") visorZoom(v.s / 1.25);
      else if (k === "0") visorAplicar(1, 0, 0);
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    v.oculta = () => { if (document.hidden) desligarGestos(); };   // câmera nunca fica ligada em segundo plano
    v.ajusta = () => visorAplicar(v.s, v.x, v.y);
    document.addEventListener("keydown", v.tecla, true);
    document.addEventListener("visibilitychange", v.oculta);
    window.addEventListener("resize", v.ajusta);
    visorToque(v);
    visorMostrar(Math.max(0, Math.min(inicio, itens.length - 1)));
    el.querySelector('[data-v="fechar"]').focus();
  }

  function fecharVisualizador(){
    const v = visor; if (!v) return;
    desligarGestos();
    document.removeEventListener("keydown", v.tecla, true);
    document.removeEventListener("visibilitychange", v.oculta);
    window.removeEventListener("resize", v.ajusta);
    v.el.remove(); visor = null;
    try { v.antes?.focus?.(); } catch(e){}
  }

  async function visorMostrar(i){
    const v = visor; if (!v || i < 0 || i >= v.itens.length || i === v.i) return;
    v.i = i;
    v.el.querySelector(".visor-tit span").textContent = v.itens[i].titulo || "";
    const n = v.el.querySelector(".visor-n"); if (n) n.textContent = `${i + 1} / ${v.itens.length}`;
    v.el.querySelectorAll('[data-v="ant"],[data-v="prox"]').forEach(b => b.disabled = b.dataset.v === "ant" ? i === 0 : i === v.itens.length - 1);
    v.cont.replaceChildren(); v.msg.textContent = "Carregando..."; v.msg.classList.remove("oculto");
    visorAplicar(1, 0, 0);
    if (!v.cache.has(i)){
      v.cache.set(i, Promise.resolve().then(() => v.itens[i].carregar()));
      if (v.cache.size > 6) v.cache.delete(v.cache.keys().next().value);   // poupa memória em PDFs longos
    }
    try {
      const no = await v.cache.get(i);
      if (visor !== v || v.i !== i) return;
      no.classList.add("visor-midia"); no.draggable = false;
      v.cont.replaceChildren(no); v.msg.classList.add("oculto");
      visorAplicar(1, 0, 0);
    } catch(e){
      v.cache.delete(i);
      if (visor === v && v.i === i) v.msg.textContent = "Não consegui carregar.";
    }
  }
  function visorIr(d){ if (visor) visorMostrar(visor.i + d); }

  // Aplica zoom (s) e deslocamento (x, y) sem deixar a imagem escapar da tela
  function visorAplicar(s, x, y){
    const v = visor; if (!v) return;
    s = Math.min(8, Math.max(1, s));
    const m = v.cont.firstElementChild, W = v.palco.clientWidth, H = v.palco.clientHeight;
    const mx = m ? Math.max(0, (m.offsetWidth * s - W) / 2) : 0, my = m ? Math.max(0, (m.offsetHeight * s - H) / 2) : 0;
    v.s = s; v.x = Math.min(mx, Math.max(-mx, x)); v.y = Math.min(my, Math.max(-my, y));
    v.cont.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`;
    const p = v.el.querySelector(".visor-pct"); if (p) p.textContent = Math.round(v.s * 100) + "%";
  }
  // Zoom mantendo parado o ponto (px, py), medido a partir do centro da tela
  function visorZoom(novo, px = 0, py = 0){
    const v = visor; if (!v) return;
    novo = Math.min(8, Math.max(1, novo));
    const k = novo / v.s;
    visorAplicar(novo, px - (px - v.x) * k, py - (py - v.y) * k);
  }

  // Mouse e toque: roda = zoom, arrastar = mover, pinça = zoom, deslizar sem zoom = trocar, duplo = aproximar
  function visorToque(v){
    const p = v.palco, dedos = new Map();
    let ini = null, teveDois = false, ultimoToque = 0, tipo = "";
    const rel = (cx, cy) => { const r = p.getBoundingClientRect(); return [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; };
    const alterna = (cx, cy) => { const [px, py] = rel(cx, cy); v.s > 1.05 ? visorAplicar(1, 0, 0) : visorZoom(2.5, px, py); };
    const estado = () => {
      const pts = [...dedos.values()];
      if (pts.length >= 2){ const [a, b] = pts;
        return { dois: true, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: rel((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), s: v.s, x: v.x, y: v.y }; }
      return pts.length ? { dois: false, p: pts[0], s: v.s, x: v.x, y: v.y } : null;
    };
    p.addEventListener("wheel", e => {
      e.preventDefault();
      const [px, py] = rel(e.clientX, e.clientY);
      visorZoom(v.s * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), px, py);
    }, { passive: false });
    p.addEventListener("dblclick", e => { if (tipo !== "touch") alterna(e.clientX, e.clientY); });
    p.addEventListener("pointerdown", e => {
      if (e.button) return;
      tipo = e.pointerType;
      if (!dedos.size) teveDois = false;
      try { p.setPointerCapture(e.pointerId); } catch(x){}
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size >= 2) teveDois = true;
      ini = estado();
    });
    p.addEventListener("pointermove", e => {
      if (!dedos.has(e.pointerId) || !ini) return;
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      const pts = [...dedos.values()];
      if (ini.dois && pts.length >= 2){
        const [a, b] = pts, d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = rel((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        const novo = Math.min(8, Math.max(1, ini.s * d / ini.d)), k = novo / ini.s;
        visorAplicar(novo, m[0] - (ini.m[0] - ini.x) * k, m[1] - (ini.m[1] - ini.y) * k);
      } else if (!ini.dois) visorAplicar(v.s, ini.x + e.clientX - ini.p[0], ini.y + e.clientY - ini.p[1]);
    });
    const solta = e => {
      if (!dedos.has(e.pointerId)) return;
      dedos.delete(e.pointerId);
      if (ini && !ini.dois && !teveDois && e.type === "pointerup"){
        const dx = e.clientX - ini.p[0], dy = e.clientY - ini.p[1];
        if (ini.s <= 1.02 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) visorIr(dx < 0 ? 1 : -1);
        else if (e.pointerType === "touch" && Math.hypot(dx, dy) < 10){
          const t = performance.now();
          if (t - ultimoToque < 300){ ultimoToque = 0; alterna(e.clientX, e.clientY); } else ultimoToque = t;
        }
      }
      ini = estado();
    };
    p.addEventListener("pointerup", solta);
    p.addEventListener("pointercancel", solta);
  }

  // ================= GESTOS COM AS MÃOS (câmera) =================
  // O reconhecimento roda no próprio aparelho (MediaPipe); nenhuma imagem da câmera é gravada ou enviada.
  // Só as mãos são lidas, mesmo com a pessoa inteira na frente da câmera.
  //   Mão aberta e parada por 3 s: liga / desliga os gestos (evita comandos sem querer)
  //   Punho fechado: arrasta a imagem
  //   Zoom — modo "2 mãos": palmas abertas se afastando / aproximando · modo "1 mão": pinça fechada subindo / descendo
  //   Mão aberta deslizando rápido para o lado: troca de imagem ou página · Polegar para baixo por 1 s: fecha
  // Cópia própria do MediaPipe 0.10.14 (Apache 2.0) e do modelo de gestos, guardada no projeto:
  // não depende de servidores de fora e a versão não muda sozinha.
  const MP_BASE = new URL("bibliotecas/mediapipe", document.baseURI).href;
  const MP_MODELO = `${MP_BASE}/gesture_recognizer.task`;
  const SOMBRA_FLAG = "omni_sombra_baixado";
  // O modo sombra já foi baixado neste computador? (o service worker guarda os arquivos no cache do navegador)
  async function sombraBaixada(){
    try { if (navigator.serviceWorker?.controller && window.caches) return !!(await caches.match(MP_MODELO, { ignoreSearch: true })); } catch(e){}
    try { return localStorage.getItem(SOMBRA_FLAG) === "1"; } catch(e){ return false; }
  }
  const MAO_LIGACOES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  let mpGestos = null;
  // Reserva: a mesma versão nos servidores públicos, usada só se a cópia do projeto não abrir
  // (ex.: página aberta direto do arquivo no computador, onde o navegador bloqueia a cópia local).
  const MP_RESERVA = { base: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14",
    modelo: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task" };
  function carregarReconhecedorMaos(){
    const montar = async (base, modelo) => {
      const { FilesetResolver, GestureRecognizer } = await import(`${base}/vision_bundle.mjs`);
      const arquivos = await FilesetResolver.forVisionTasks(`${base}/wasm`);
      const opcoes = d => ({ baseOptions: { modelAssetPath: modelo, delegate: d }, runningMode: "VIDEO", numHands: 2 });
      try { return await GestureRecognizer.createFromOptions(arquivos, opcoes("GPU")); }
      catch(e){ return await GestureRecognizer.createFromOptions(arquivos, opcoes("CPU")); }
    };
    if (!mpGestos) mpGestos = montar(MP_BASE, MP_MODELO)
      .catch(e => { console.warn("Modo sombra: cópia do projeto não abriu, usando a reserva.", e); return montar(MP_RESERVA.base, MP_RESERVA.modelo); })
      .catch(e => { mpGestos = null; throw e; });
    return mpGestos;
  }

  // Botões "1 mão" / "2 mãos": liga no modo escolhido, troca de modo sem religar a câmera, ou desliga
  function alternarGestos(modo){
    const v = visor; if (!v) return;
    if (!v.g) return ligarGestos(modo);
    if (v.g.modo === modo) return desligarGestos();
    v.g.modo = modo; v.g.zoom = v.g.arrasto = v.g.cmd = null; v.g.hist = [];
    marcarBotoesGestos(v); if (v.g.rec) gestoStatus(v);
  }
  function marcarBotoesGestos(v){
    v.el.querySelectorAll(".visor-gestos").forEach(b => b.classList.toggle("on", !!v.g && b.dataset.v === "gestos" + v.g.modo));
  }

  async function ligarGestos(modo = 2){
    const v = visor; if (!v || v.g) return;
    // Veio do "mouse pelo dedo": troca direto (a câmera passa para os gestos) e volta para o mouse ao sair
    const doMouse = !!mouseG;
    if (doMouse) desligarMouseGesto(true);
    if (!navigator.mediaDevices?.getUserMedia) return aviso("Este navegador não permite usar a câmera aqui.");
    // Primeira vez neste computador: avisa do download e só segue se a pessoa aceitar
    const primeira = !(await sombraBaixada());
    if (primeira){
      const ok = await confirmar("Modo sombra\n\nPara controlar as imagens com gestos pela câmera, este computador precisa baixar o leitor de mãos (cerca de 18 MB).\n\nIsso acontece só uma vez: depois fica guardado no navegador. A imagem da câmera não sai do computador.",
        { sim: "Baixar e usar", nao: "Agora não" });
      if (!ok || visor !== v || v.g) return;
    }
    const cam = v.el.querySelector(".visor-cam"), video = cam.querySelector("video");
    const g = v.g = { modo, doMouse, ativo: false, raf: 0, ult: -1, tq: 0, seg: null, soltar: false, hist: [], troca: 0, fecha: 0, zoom: null, arrasto: null, semMao: performance.now() };
    marcarBotoesGestos(v);
    cam.classList.remove("oculto");
    gestoStatus(v, "Abrindo a câmera...");
    try {
      g.stream = await abrirCameraGestos(video, () => visor === v && v.g === g);
      if (visor !== v || v.g !== g) return g.stream.getTracks().forEach(t => t.stop());
      if (video.videoWidth) cam.querySelector(".visor-cam-vid").style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
      gestoStatus(v, primeira && !mpGestos ? "Baixando o modo sombra (só desta vez)..." : "Preparando a leitura das mãos...");
      g.rec = await carregarReconhecedorMaos();
      try { localStorage.setItem(SOMBRA_FLAG, "1"); } catch(e){}
      if (visor !== v || v.g !== g) return;
      gestoStatus(v);
      const quadro = () => {
        if (visor !== v || v.g !== g) return;
        g.raf = requestAnimationFrame(quadro);
        const t = performance.now();
        if (video.readyState < 2 || video.currentTime === g.ult || t - g.tq < 45) return;   // ~20 leituras por segundo
        g.ult = video.currentTime; g.tq = t;
        let res; try { res = g.rec.recognizeForVideo(video, t); } catch(e){ return; }
        processarGestos(v, g, res, t);
      };
      quadro();
    } catch(e){
      console.error("Gestos:", e);
      if (visor === v && v.g === g) desligarGestos();
      const n = e?.name || "";
      aviso(n === "NotAllowedError" || n === "SecurityError" ? "A câmera não foi liberada. Permita o acesso à câmera no navegador."
        : n === "NotFoundError" || n === "OverconstrainedError" ? "Nenhuma câmera encontrada neste aparelho."
        : n === "NotReadableError" || n === "TrackStartError" || n === "AbortError" || n === "TimeoutError" ? "Nenhuma câmera respondeu. Escolha a câmera do aparelho (não as virtuais) nas configurações de câmera do navegador e tente de novo."
        : !g.stream ? `Não consegui abrir a câmera (${n || "erro desconhecido"}). Tente de novo.`
        : `Não consegui carregar a leitura das mãos. Verifique a internet e tente de novo (${n || e?.message || "erro"}).`);
    }
  }

  // Abre a câmera tentando uma de cada vez: a última que funcionou, a padrão e depois as demais.
  // Câmeras virtuais (programas de gravação/transmissão) ficam por último, pois costumam não ter imagem.
  async function abrirCameraGestos(video, valido){
    const VIRTUAL = /virtual|obs|lsv|bycast|broadcast|manycam|xsplit|snap|streamlabs|vcam|ndi|droidcam|iriun|epoc|nvidia|camo|mmhmm/i;
    const prazo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("sem imagem"), { name: "TimeoutError" })), ms))]);
    const testar = async id => {
      const pedido = navigator.mediaDevices.getUserMedia({ video: { ...(id ? { deviceId: { exact: id } } : { facingMode: "user" }), width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      let s;
      try { s = await prazo(pedido, 10000); }
      catch(e){ pedido.then(x => x.getTracks().forEach(t => t.stop()), () => {}); throw e; }
      try {
        video.srcObject = s;
        await prazo(video.play(), 5000);
        for (let i = 0; !video.videoWidth && i < 30; i++) await new Promise(r => setTimeout(r, 100));
        if (!video.videoWidth) throw Object.assign(new Error("sem imagem"), { name: "TimeoutError" });
        return s;
      } catch(e){ s.getTracks().forEach(t => t.stop()); video.srcObject = null; throw e; }
    };
    const salva = lerLocal("po_camera_gestos");
    const tentados = new Set();
    let erro = null;
    const tentar = async id => {
      if (tentados.has(id ?? "")) return null; tentados.add(id ?? "");
      try {
        const s = await testar(id);
        gravarLocal("po_camera_gestos", s.getVideoTracks()[0]?.getSettings?.().deviceId || null);
        return s;
      } catch(e){ if (e?.name === "NotAllowedError" || e?.name === "SecurityError") throw e; erro = e; return null; }
    };
    let s = (salva && await tentar(salva)) || await tentar(null);
    if (s || !valido()) return s || Promise.reject(erro);
    const lista = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === "videoinput" && d.deviceId);
    lista.sort((a, b) => VIRTUAL.test(a.label) - VIRTUAL.test(b.label));
    for (const d of lista){
      if (!valido()) break;
      if ((s = await tentar(d.deviceId))) return s;
    }
    throw erro || Object.assign(new Error("sem câmera"), { name: "NotFoundError" });
  }

  function desligarGestos(){
    const v = visor; if (!v?.g) return;
    const g = v.g; v.g = null;
    cancelAnimationFrame(g.raf);
    g.stream?.getTracks().forEach(t => t.stop());
    const cam = v.el.querySelector(".visor-cam");
    cam.classList.add("oculto"); cam.classList.remove("ativo");
    cam.querySelector("video").srcObject = null;
    marcarBotoesGestos(v);
    visorAnel(v, 0);
    // Saiu do modo sombra (fechou a imagem ou desligou os gestos): volta para o mouse pelo dedo, sem tocar na tela
    if (g.doMouse && !document.hidden && document.body.classList.contains("logado")) setTimeout(() => { if (!mouseG && !visor?.g) alternarMouseGesto(); }, 0);
  }

  function definirGestosAtivos(v, g, on){
    g.ativo = on; g.zoom = g.arrasto = g.cmd = null; g.hist = []; g.fecha = 0; g.semMao = performance.now();
    v.el.querySelector(".visor-cam").classList.toggle("ativo", on);
    gestoStatus(v);
    aviso(on ? "Gestos ativados" : "Gestos desativados");
  }

  // Ilustrações animadas da janela de orientação (como a mão fica e como se move)
  const ICG = (() => {
    const svg = c => `<svg viewBox="0 0 36 28" fill="currentColor" aria-hidden="true">${c}</svg>`;
    const mao = `<rect x="11" y="5" width="3" height="10" rx="1.5"/><rect x="15" y="3" width="3" height="12" rx="1.5"/><rect x="19" y="4" width="3" height="11" rx="1.5"/><rect x="23" y="7" width="2.8" height="8" rx="1.4"/><rect x="11" y="12" width="14.8" height="12" rx="4.5"/><rect x="7.5" y="13" width="3" height="8.5" rx="1.5" transform="rotate(-32 9 17)"/>`;
    const punho = `<rect x="12" y="8" width="12" height="13" rx="4"/><rect x="10.5" y="13" width="9" height="3.4" rx="1.7" opacity=".5"/>`;
    const seta = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".6"';
    return {
      aberta: svg(`<g class="ga-pulsa">${mao}</g>`),
      punho: svg(punho),
      mover: svg(`<path ${seta} d="M16 3.5l2-2 2 2M16 24.5l2 2 2-2M5.5 12.5l-2 2 2 2M30.5 12.5l2 2-2 2"/><g class="ga-mover">${punho}</g>`),
      palmas: svg(`<path ${seta} d="M6 11l-3 3 3 3M30 11l3 3-3 3"/><rect class="ga-esq" x="13" y="5" width="4.6" height="18" rx="2.3"/><rect class="ga-dir" x="18.4" y="5" width="4.6" height="18" rx="2.3"/>`),
      deslizar: svg(`<g class="ga-desl"><path ${seta} d="M30 10h4M29 14h5M30 18h4"/>${mao}</g>`),
      polegar: svg(`<g class="ga-pol"><rect x="12" y="4" width="12" height="12" rx="4"/><rect x="13" y="13" width="3.6" height="11" rx="1.8"/></g>`),
      solta: svg(`<g class="ga-solta">${mao}</g>`),
      pinca: svg(`<path ${seta} d="M29 6l2.5-2.5L34 6M29 22l2.5 2.5L34 22"/><g class="ga-sobe"><rect x="11" y="12" width="12" height="12" rx="4"/><rect x="16" y="4" width="3.2" height="11" rx="1.6" transform="rotate(-18 17.6 14)"/><rect x="9" y="9" width="3.2" height="9" rx="1.6" transform="rotate(38 10.6 17)"/><circle cx="14.6" cy="5.6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".8"/></g>`),
      vee: svg(`<g class="ga-desl"><path ${seta} d="M30 10h4M29 14h5M30 18h4"/><rect x="13" y="2.5" width="3" height="12" rx="1.5" transform="rotate(-12 14.5 14)"/><rect x="19" y="2.5" width="3" height="12" rx="1.5" transform="rotate(12 20.5 14)"/><rect x="11.5" y="12" width="13" height="12" rx="4.5"/></g>`)
    };
  })();

  function gestoStatus(v, txt){
    const st = v.el.querySelector(".visor-cam-st"); if (!st) return;
    if (txt){ st.innerHTML = `<b>${esc(txt)}</b>`; return; }
    const umaMao = v.g?.modo === 1, ativo = !!v.g?.ativo;
    const item = (ic, gesto, acao, cls = "") => `<li class="${cls}"><i class="gi">${ic}</i><div><b>${gesto}</b><span>${acao}</span></div></li>`;
    st.innerHTML = `<b>${ativo ? "Gestos ativos" : "Gestos em espera"} · ${umaMao ? "1 mão" : "2 mãos"}</b>
      <ul>
        ${umaMao && ativo ? item(ICG.solta, "Mão aberta", "solta: mexa à vontade, nada acontece")
          : item(ICG.aberta, "Mão aberta parada 3 s", ativo ? "desativar" : "ativar", ativo ? "" : "destaque")}
        ${umaMao ? `${item(ICG.mover, "Punho fechado", "segura e move a imagem")}
        ${item(ICG.pinca, "Pinça e subir / descer", "aumentar / diminuir zoom")}
        ${item(ICG.vee, "Dois dedos deslizando", "trocar imagem")}`
        : `${item(ICG.mover, "Punho fechado", "mover a imagem")}
        ${item(ICG.palmas, "Palmas juntas e afastar", "aumentar zoom · aproximar diminui")}
        ${item(ICG.deslizar, "Deslizar a mão para o lado", "trocar imagem")}`}
        ${item(ICG.polegar, "Polegar para baixo 1 s", "fechar")}
      </ul>`;
  }

  // Anel de progresso no centro da tela (ativar, desativar, fechar)
  function visorAnel(v, p, txt){
    const an = v.el.querySelector(".visor-anel");
    if (!p){ an.classList.add("oculto"); return; }
    an.classList.remove("oculto");
    an.style.setProperty("--p", Math.min(1, p).toFixed(3));
    if (txt) an.querySelector("span").textContent = txt;
  }

  function processarGestos(v, g, res, t){
    // Cada mão: gesto reconhecido e centro da palma (x espelhado: mover a mão para a direita = direita na tela)
    const maos = (res.landmarks || []).map((lm, k) => {
      const c = res.gestures?.[k]?.[0], palma = [0, 5, 9, 13, 17].map(j => lm[j]);
      return { gesto: c && c.score > 0.55 ? c.categoryName : "None", lm,
        x: 1 - palma.reduce((s, q) => s + q.x, 0) / 5, y: palma.reduce((s, q) => s + q.y, 0) / 5 };
    });
    desenharMaos(v, maos, g.ativo);
    if (maos.length) g.semMao = t;

    // O reconhecedor às vezes "pisca" (perde o gesto por 1 ou 2 leituras). Essas falhas curtas
    // são toleradas (GRACA ms) para não zerar a contagem nem interromper zoom e arrasto.
    const GRACA = 400;

    // 1) Uma mão aberta e parada por 3 s: liga ou desliga.
    //    No modo "1 mão", com os gestos ligados, a mão aberta é a "mão solta" e não desliga nada.
    const aberta = maos.length === 1 && maos[0].gesto === "Open_Palm" && !(g.modo === 1 && g.ativo) ? maos[0] : null;
    if (aberta) g.abertaVista = t;
    if (!aberta){
      if (t - (g.abertaVista || 0) > GRACA){ g.soltar = false; if (g.seg){ g.seg = null; visorAnel(v, 0); } }
    }
    else if (!g.soltar){
      if (!g.seg || Math.hypot(aberta.x - g.seg.x, aberta.y - g.seg.y) > 0.08) g.seg = { x: aberta.x, y: aberta.y, t0: t };
      const p = (t - g.seg.t0) / 3000;
      visorAnel(v, p > 0.12 ? p : 0, g.ativo ? "Desativando gestos" : "Ativando gestos");
      if (p >= 1){ g.seg = null; g.soltar = true; visorAnel(v, 0); return definirGestosAtivos(v, g, !g.ativo); }
    }
    if (!g.ativo) return;
    if (t - g.semMao > 90000) return definirGestosAtivos(v, g, false);   // 1,5 min sem mãos: desliga sozinho

    // 2) Polegar para baixo por 1 s: fecha
    const polegar = maos.some(m => m.gesto === "Thumb_Down");
    if (polegar) g.fechaVista = t;
    if (polegar || (g.fecha && t - g.fechaVista < GRACA)){
      g.fecha = g.fecha || t;
      const p = (t - g.fecha) / 1000;
      visorAnel(v, p, "Fechando");
      if (p >= 1) fecharVisualizador();
      return;
    }
    if (g.fecha){ g.fecha = 0; visorAnel(v, 0); }

    if (g.modo === 1) return gestosUmaMao(v, g, maos, t, GRACA);

    const punhos = maos.filter(m => m.gesto === "Closed_Fist");
    // 3) Modo duas mãos: duas mãos abertas (palmas juntas ou afastadas) — afastar aumenta o zoom, aproximar diminui.
    //    Com as palmas encostadas a câmera nem sempre reconhece "mão aberta"; basta uma delas aberta para começar
    //    e nenhuma fechada / polegar para continuar.
    const naoAberta = m => ["Closed_Fist", "Thumb_Up", "Thumb_Down"].includes(m.gesto);
    if (g.modo === 2 && maos.length === 2 && !maos.some(naoAberta) && (g.zoom || maos.some(m => m.gesto === "Open_Palm"))){
      const d = Math.hypot(maos[0].x - maos[1].x, maos[0].y - maos[1].y);
      if (!g.zoom) g.zoom = { d0: d, d, s: v.s };
      g.zoom.d = g.zoom.d * 0.82 + d * 0.18;   // amortecido: zoom suave, sem trancos
      g.arrasto = null; g.hist = []; g.zoomVisto = t; g.troca = Math.max(g.troca, t + 700);
      // Escala exponencial pela distância: afastar ~1/3 da tela dobra o zoom (não "explode" com as palmas encostadas)
      return visorZoom(g.zoom.s * Math.exp((g.zoom.d - g.zoom.d0) * 2.2));
    }
    if (g.zoom && t - g.zoomVisto < GRACA) return;   // falha curta: mantém o zoom em andamento
    g.zoom = null;

    // 4) Um punho: segura e arrasta a imagem
    if (punhos.length === 1){
      const m = punhos[0];
      if (!g.arrasto) g.arrasto = { x: m.x, y: m.y, sx: m.x, sy: m.y, vx: v.x, vy: v.y };
      const A = g.arrasto;
      A.sx = A.sx * 0.35 + m.x * 0.65; A.sy = A.sy * 0.35 + m.y * 0.65;   // responde mais na hora
      g.hist = []; g.arrastoVisto = t;
      return visorAplicar(v.s, A.vx + (A.sx - A.x) * v.palco.clientWidth * 2.6, A.vy + (A.sy - A.y) * v.palco.clientHeight * 2.6);
    }
    if (g.arrasto && t - g.arrastoVisto < GRACA) return;   // falha curta: mantém o arrasto em andamento
    g.arrasto = null;

    // 5) Uma mão deslizando rápido para o lado: troca de imagem / página
    if (maos.length === 1){
      const m = maos[0];
      g.hist.push({ x: m.x, y: m.y, t });
      while (t - g.hist[0].t > 400) g.hist.shift();
      const dx = m.x - g.hist[0].x, dy = m.y - g.hist[0].y;
      if (t > g.troca && Math.abs(dx) > 0.2 && Math.abs(dx) > Math.abs(dy) * 1.5){
        visorIr(dx < 0 ? 1 : -1);
        g.troca = t + 900; g.hist = []; g.seg = null; visorAnel(v, 0);
      }
    } else g.hist = [];
  }

  // Modo "1 mão" (como um mouse): a mão aberta é a "mão solta" — mexe à vontade sem efeito nenhum.
  //   Punho fechado = segura e move a imagem · Pinça (polegar encostado no indicador) = segura o zoom:
  //   subir aumenta, descer diminui · Dois dedos (V) deslizando para o lado = trocar imagem.
  // Ao abrir a mão o comando solta; o próximo parte da posição atual da mão, então nada pula.
  function gestosUmaMao(v, g, maos, t, GRACA){
    // Com duas mãos na câmera, vale a que está fazendo algum gesto de comando
    const m = maos.find(x => x.gesto === "Closed_Fist" || x.gesto === "Victory" || pincaFechada(x, g.cmd?.tipo === "zoom")) || maos[0];
    let tipo = null;
    if (m){
      if (m.gesto === "Closed_Fist") tipo = "mover";
      else if (m.gesto === "Victory") tipo = "trocar";
      else if (pincaFechada(m, g.cmd?.tipo === "zoom")) tipo = "zoom";
    }
    if (!tipo){
      // Falha curta da leitura (ou a mão sumiu um instante): mantém o comando; senão, solta
      if (g.cmd && t - g.cmdVisto < (m ? 250 : GRACA)) return;
      g.cmd = null; return;
    }
    g.cmdVisto = t;
    if (g.cmd?.tipo !== tipo) g.cmd = { tipo, s: v.s, vx: v.x, vy: v.y, x: m.x, y: m.y, sx: m.x, sy: m.y, hist: [] };
    const C = g.cmd;
    if (tipo === "zoom"){
      C.sy = C.sy * 0.82 + m.y * 0.18;   // amortecido: zoom suave
      return visorZoom(C.s * Math.exp((C.y - C.sy) * 2.5));   // subir ~1/4 da tela dobra o zoom
    }
    if (tipo === "mover"){
      C.sx = C.sx * 0.35 + m.x * 0.65; C.sy = C.sy * 0.35 + m.y * 0.65;
      return visorAplicar(v.s, C.vx + (C.sx - C.x) * v.palco.clientWidth * 2.6, C.vy + (C.sy - C.y) * v.palco.clientHeight * 2.6);
    }
    C.hist.push({ x: m.x, y: m.y, t });
    while (t - C.hist[0].t > 450) C.hist.shift();
    const dx = m.x - C.hist[0].x, dy = m.y - C.hist[0].y;
    if (t > g.troca && Math.abs(dx) > 0.15 && Math.abs(dx) > Math.abs(dy) * 1.5){
      visorIr(dx < 0 ? 1 : -1);
      g.troca = t + 900; C.hist = [];
    }
  }

  // Pinça fechada: ponta do polegar encostada na do indicador (medida em relação ao tamanho da mão,
  // para não depender da distância até a câmera). Já segurando, solta só com os dedos bem abertos.
  function pincaFechada(m, segurando){
    if (["Closed_Fist", "Victory", "Thumb_Up", "Thumb_Down"].includes(m.gesto)) return false;
    const lm = m.lm, d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    return d(4, 8) / (d(0, 9) || 1e-6) < (segurando ? 0.42 : 0.28);
  }

  // ===== Mouse pelo dedo (só PC, teste) =====
  // O cursor segue o meio da mão (mexer os dedos não desloca o cursor).
  // Clique: pinça rápida (polegar encostando no indicador). O clique cai onde o cursor estava
  // um instante antes da pinça, e o cursor fica parado enquanto a pinça está fechada.
  const MOUSE_GANHO = 1.8;                     // alcance: pouco movimento da mão já cobre a tela
  const MOUSE_PINCA = 0.28, MOUSE_SOLTA = 0.42;   // polegar–indicador em relação ao tamanho da mão (folga evita piscar)
  const MOUSE_VOLTA = 180;                     // ms: o clique usa a posição de um instante antes da pinça
  var mouseG = null;
  const SO_PC_MOUSE = !matchMedia("(hover:none), (pointer:coarse)").matches;

  function criarBotaoMouse(){
    if (!SO_PC_MOUSE || document.getElementById("mouseGestoBtn")) return;
    const b = document.createElement("button");
    b.id = "mouseGestoBtn"; b.type = "button"; b.className = "mouse-gesto-btn";
    b.textContent = "Mouse pelo dedo";
    b.title = "Liga ou desliga o mouse pela câmera (só computador)";
    b.onclick = () => alternarMouseGesto();
    document.body.appendChild(b);
    document.addEventListener("visibilitychange", () => { if (document.hidden) desligarMouseGesto(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", criarBotaoMouse); else criarBotaoMouse();

  async function alternarMouseGesto(){
    if (mouseG) return desligarMouseGesto();
    if (visor?.g){ visor.g.doMouse = false; desligarGestos(); }   // troca direto dos gestos da imagem para o mouse
    if (!navigator.mediaDevices?.getUserMedia) return aviso("Este navegador não permite usar a câmera aqui.");
    if (!(await sombraBaixada())){
      const ok = await confirmar("Mouse pelo dedo\n\nPara usar o mouse pelo dedo indicador, este computador precisa baixar o leitor de mãos (cerca de 18 MB).\n\nIsso acontece só uma vez: depois fica guardado no navegador. A imagem da câmera não sai do computador.",
        { sim: "Baixar e usar", nao: "Agora não" });
      if (!ok || mouseG) return;
    }
    const painel = document.createElement("div"); painel.className = "mouse-painel";
    painel.innerHTML = `<video playsinline muted></video><div class="mouse-painel-txt">Abrindo a câmera...</div>`;
    const cursor = document.createElement("div"); cursor.className = "mouse-cursor";
    document.body.append(painel, cursor);
    const g = mouseG = { raf: 0, ult: -1, tq: 0, x: innerWidth / 2, y: innerHeight / 2, baixo: false, clicouEm: 0, semMao: 0, hist: [],
      painel, cursor, video: painel.querySelector("video"), txt: painel.querySelector(".mouse-painel-txt") };
    try {
      g.stream = await abrirCameraGestos(g.video, () => mouseG === g);
      if (mouseG !== g) return g.stream.getTracks().forEach(t => t.stop());
      g.txt.textContent = "Preparando a leitura das mãos...";
      g.rec = await carregarReconhecedorMaos();
      try { localStorage.setItem(SOMBRA_FLAG, "1"); } catch(e){}
      if (mouseG !== g) return;
      g.txt.textContent = "Mova a mão para mexer o cursor. Encoste o polegar no indicador para clicar.";
      const quadro = () => {
        if (mouseG !== g) return;
        g.raf = requestAnimationFrame(quadro);
        const t = performance.now();
        if (g.video.readyState < 2 || g.video.currentTime === g.ult || t - g.tq < 45) return;   // ~20 leituras por segundo
        g.ult = g.video.currentTime; g.tq = t;
        let res; try { res = g.rec.recognizeForVideo(g.video, t); } catch(e){ return; }
        processarMouse(g, res, t);
      };
      quadro();
    } catch(e){
      console.error("Mouse pelo dedo:", e);
      if (mouseG === g) desligarMouseGesto();
      aviso(e?.name === "NotAllowedError" || e?.name === "SecurityError" ? "A câmera não foi liberada. Permita o acesso à câmera no navegador."
        : "Não consegui ligar a câmera ou a leitura das mãos. Verifique a câmera e a internet e tente de novo.");
    }
  }

  function processarMouse(g, res, t){
    const lm = res.landmarks?.[0];
    if (!lm){
      if (t - g.semMao > 400){ g.baixo = false; g.cursor.style.display = "none"; g.cursor.classList.remove("clique"); }
      return;
    }
    g.semMao = t;
    g.cursor.style.display = "block";
    const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    const r = d(4, 8) / (d(0, 9) || 1e-6);   // distância polegar–indicador em relação ao tamanho da mão
    if (!g.baixo && r < MOUSE_PINCA){
      g.baixo = true; g.cursor.classList.add("clique");
      // Volta o cursor para onde estava um instante antes da pinça (o gesto mexe um pouco a mão)
      const antes = g.hist.find(h => t - h.t <= MOUSE_VOLTA) || { x: g.x, y: g.y };
      g.x = antes.x; g.y = antes.y; g.hist = [];
      if (t - g.clicouEm > 400){ g.clicouEm = t; clicarEm(g.x, g.y); }
    } else if (g.baixo && r > MOUSE_SOLTA){
      g.baixo = false; g.cursor.classList.remove("clique");
    }
    if (!g.baixo){
      // Meio da mão (pulso e bases dos dedos), com x espelhado como num espelho
      const pm = [0, 5, 9, 13, 17], mx = pm.reduce((s, j) => s + lm[j].x, 0) / 5, my = pm.reduce((s, j) => s + lm[j].y, 0) / 5;
      const tx = Math.min(1, Math.max(0, (0.5 - mx) * MOUSE_GANHO + 0.5)) * innerWidth;
      const ty = Math.min(1, Math.max(0, (my - 0.5) * MOUSE_GANHO + 0.5)) * innerHeight;
      g.x = g.x * 0.55 + tx * 0.45; g.y = g.y * 0.55 + ty * 0.45;   // suaviza o tremor
      g.hist.push({ x: g.x, y: g.y, t });
      while (g.hist.length && t - g.hist[0].t > 600) g.hist.shift();
    }
    g.cursor.style.transform = `translate(${g.x}px, ${g.y}px)`;
  }

  // Clique no elemento sob o cursor (eventos iguais aos de um mouse)
  function clicarEm(x, y){
    const el = document.elementFromPoint(x, y); if (!el) return;
    const o = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 };
    const p = { ...o, pointerId: 1, pointerType: "mouse", isPrimary: true };
    el.dispatchEvent(new PointerEvent("pointerdown", p));
    el.dispatchEvent(new MouseEvent("mousedown", o));
    el.closest("input, textarea, select, [contenteditable]")?.focus?.();
    el.dispatchEvent(new PointerEvent("pointerup", p));
    el.dispatchEvent(new MouseEvent("mouseup", o));
    el.dispatchEvent(new MouseEvent("click", o));
  }

  function desligarMouseGesto(silencioso){
    const g = mouseG; if (!g) return;
    mouseG = null;
    cancelAnimationFrame(g.raf);
    g.stream?.getTracks().forEach(t => t.stop());
    g.video.srcObject = null;
    g.painel.remove(); g.cursor.remove();
    if (!silencioso) aviso("Mouse pelo dedo desligado");
  }

  // Miniatura da câmera com os pontos das mãos (para a pessoa ver que está sendo lida)
  function desenharMaos(v, maos, ativo){
    const cv = v.el.querySelector(".visor-cam canvas"); if (!cv) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = ctx.fillStyle = ativo ? "#6FE0A0" : "#FFFFFF";
    ctx.lineWidth = 2 * dpr;
    for (const m of maos){
      const P = m.lm.map(q => [(1 - q.x) * W, q.y * H]);
      ctx.beginPath();
      for (const [a, b] of MAO_LIGACOES){ ctx.moveTo(...P[a]); ctx.lineTo(...P[b]); }
      ctx.stroke();
      for (const q of P){ ctx.beginPath(); ctx.arc(q[0], q[1], 2.2 * dpr, 0, 7); ctx.fill(); }
    }
  }

  function adicionarExameAvulso(c){
    abrirModal(`<h3>Adicionar exame</h3><div class="sub">${esc(nomeCid(c))}</div>
      <div class="pdf-anexo" id="ex_pdf_box">
        <button type="button" class="sec" id="ex_pdf_btn">Anexar PDF do exame</button>
        <input type="file" id="ex_pdf" accept="application/pdf" style="display:none">
        <span id="ex_pdf_nome" class="nada"></span>
      </div>
      <label class="obrig">Título / nome do exame</label>
      <input id="ex_titulo" placeholder="Ex.: Radiografia periapical 36, Hemograma completo">
      <label>Tipo</label>
      <div class="seg" id="ex_tipo_seg">
        <button data-tp="Radiografia" class="on">Radiografia</button>
        <button data-tp="Laboratório">Laboratório</button>
        <button data-tp="Imagem">Imagem</button>
        <button data-tp="Outro">Outro</button>
      </div>
      <label>Data de realização</label>
      <input type="date" id="ex_data" value="${hojeISO()}">
      <label>Descrição / solicitação</label>
      <textarea id="ex_desc" rows="2" placeholder="Ex.: Radiografia da região periapical dos dentes 35 e 36"></textarea>
      <label>Resultado / laudo</label>
      <textarea id="ex_resultado" rows="3" placeholder="Cole aqui o laudo ou o resultado (opcional)"></textarea>
      <label>Link do arquivo (opcional)</label>
      <input id="ex_url" type="url" placeholder="https://...">
      <div id="ex_msg" class="msg"></div>
      <div class="acoes">
        <button class="sec" onclick="fecharModal()">Cancelar</button>
        <button class="verde" id="ex_ok">Salvar</button>
      </div>`, true);
    let tipoEx = "Radiografia", pdfArq = null;
    $("ex_tipo_seg").querySelectorAll("button").forEach(b => b.onclick = () => {
      tipoEx = b.dataset.tp;
      $("ex_tipo_seg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    });

    // Anexar PDF: guarda o arquivo e tenta ler o texto para preencher os campos vazios
    $("ex_pdf_btn").onclick = () => $("ex_pdf").click();
    $("ex_pdf").onchange = async e => {
      const arq = e.target.files[0]; e.target.value = "";
      if (!arq) return;
      const m = t => { $("ex_msg").className = "msg erro"; $("ex_msg").textContent = t; };
      if (arq.size > 4 * 1024 * 1024) return m("PDF muito grande (limite de 4 MB).");
      $("ex_msg").textContent = ""; $("ex_pdf_nome").textContent = "Lendo o PDF...";
      pdfArq = arq;
      const nomeSemExt = arq.name.replace(/\.pdf$/i, "");
      if (!$("ex_titulo").value.trim()) $("ex_titulo").value = nomeSemExt;
      const texto = await lerTextoPdf(arq).catch(() => "");
      if (texto && !$("ex_resultado").value.trim()) $("ex_resultado").value = texto.slice(0, 4000);
      $("ex_pdf_nome").innerHTML = `${esc(arq.name)} · <a href="#" id="ex_pdf_rem" style="color:var(--erro)">remover</a>`;
      $("ex_pdf_rem").onclick = ev => { ev.preventDefault(); pdfArq = null; $("ex_pdf_nome").textContent = ""; };
    };

    $("ex_ok").onclick = async () => {
      const titulo = $("ex_titulo").value.trim();
      const m = t => { $("ex_msg").className = "msg erro"; $("ex_msg").textContent = t; };
      if (!titulo && !pdfArq) return m("Informe o título ou anexe um PDF.");
      $("ex_ok").disabled = true;
      // 1) envia o PDF ao Storage (pasta = unidade / paciente)
      let caminho = null;
      if (pdfArq){
        caminho = `${unidade.id}/${c.id}/${crypto.randomUUID()}.pdf`;
        const { error: eUp } = await sb.storage.from("exames").upload(caminho, pdfArq, { contentType: "application/pdf" });
        if (eUp){ $("ex_msg").className = "msg erro"; $("ex_msg").textContent = "Erro ao enviar o PDF: " + eUp.message; $("ex_ok").disabled = false; return; }
      }
      // 2) grava o registro com o caminho do arquivo
      const { error } = await sb.from("exames_clinicos").insert({
        unidade_id: unidade.id, cidadao_id: c.id, profissional_id: usuario.id,
        titulo: titulo || pdfArq?.name.replace(/\.pdf$/i, "") || "Exame",
        tipo: tipoEx,
        realizada_em: $("ex_data").value || null,
        descricao: $("ex_desc").value.trim() || null,
        resultado: $("ex_resultado").value.trim() || null,
        arquivo_url: $("ex_url").value.trim() || null,
        arquivo_nome: pdfArq?.name || null,
        arquivo_path: caminho
      });
      if (error){
        // se a gravação falhou, apaga o PDF que acabou de ser enviado
        if (caminho) await sb.storage.from("exames").remove([caminho]);
        $("ex_msg").className = "msg erro"; $("ex_msg").textContent = "Erro: " + error.message; $("ex_ok").disabled = false; return;
      }
      fecharModal();
      if (prontuarioId === c.id && prontuarioAba === "exames") prExames(c);
    };
  }

  // Fotos do paciente (registros guardados no banco). A lista carrega só as miniaturas;
  // a foto grande vem apenas ao abrir uma delas. Marcar/desmarcar usa a lista já carregada.
  const ICONE_TRES_PONTOS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
  let fotosLista = [], fotosSel = null;          // fotosSel = { cid, ids: Set } enquanto o modo "Selecionar" está ligado
  const podeMexerFoto = f => f.profissional_id === usuario.id || usuario.admin;

  async function prFotos(c){
    const { data, error } = await sb.from("fotos_cidadao").select("id, miniatura, descricao, criado_em, profissional_id")
      .eq("cidadao_id", c.id).order("criado_em", { ascending: false }).limit(100);
    if (prontuarioId !== c.id || prontuarioAba !== "fotos") return;
    if (error) return prCorpo(`<div class="vazio">Erro: ${esc(error.message)}</div>`);
    fotosLista = data;
    if (fotosSel && fotosSel.cid !== c.id) fotosSel = null;
    desenharFotos(c);
  }

  function desenharFotos(c){
    if (prontuarioId !== c.id || prontuarioAba !== "fotos") return;
    const data = fotosLista;
    const sel = fotosSel && fotosSel.cid === c.id ? fotosSel : null;
    if (sel) for (const id of [...sel.ids]) if (!data.some(f => String(f.id) === id)) sel.ids.delete(id);
    const n = sel ? sel.ids.size : 0;
    const el = prCorpo(`<div class="bloco doc-bloco"><h4><span>${titQtd("Fotos", data.length)}</span></h4>
        <div class="foto-add">
          <input id="fo_desc" placeholder="Descrição (opcional), ex.: radiografia inicial" maxlength="80">
          <div class="foto-acoes">
            <button class="sec" id="fo_add">Adicionar fotos</button>
            ${data.length ? `<button class="sec" id="fo_sel">${sel ? "Cancelar seleção" : "Selecionar"}</button>` : ""}
          </div>
          <input type="file" id="fo_arq" accept="image/*" multiple style="display:none">
          <div class="msg" id="fo_msg"></div>
        </div>
        ${sel && data.length ? `<div class="foto-barra">
            <span>${n} selecionada${n === 1 ? "" : "s"}</span>
            <button class="sec mini" id="fo_todas">${n === data.length ? "Desmarcar todas" : "Marcar todas"}</button>
            <span class="grow"></span>
            <button class="sec mini" id="fo_baixar" ${n ? "" : "disabled"}>Baixar PDF</button>
            <button class="sec mini" id="fo_enviar" ${n ? "" : "disabled"}>Enviar PDF</button>
            <button class="mini" id="fo_apagar" ${n ? "" : "disabled"}>Excluir</button>
          </div>` : ""}
        ${data.length ? `<div class="fotos-grade">${data.map(f => `<div class="foto-card${sel && sel.ids.has(String(f.id)) ? " marcada" : ""}" data-foto="${f.id}">
            <div class="foto-img">
              <img src="${f.miniatura}" alt="">
              ${sel ? `<i class="foto-check">✓</i>` : podeMexerFoto(f) ? `<button class="foto-dots" data-menu="${f.id}" aria-label="Opções da foto">${ICONE_TRES_PONTOS}</button>` : ""}
            </div>
            <b>${esc(f.descricao || "Sem descrição")}</b>
            <span>${new Date(f.criado_em).toLocaleDateString("pt-BR")}</span></div>`).join("")}</div>`
        : '<div class="nada">Nenhuma foto salva.</div>'}
      </div>`);
    const aqui = () => prontuarioId === c.id && prontuarioAba === "fotos";

    $("fo_add").onclick = () => $("fo_arq").click();
    $("fo_arq").onchange = async e => {
      const arqs = [...e.target.files]; e.target.value = "";
      if (!arqs.length) return;
      const msg = $("fo_msg"), botao = $("fo_add"), desc = $("fo_desc").value.trim() || null;
      botao.disabled = true; msg.className = "msg"; msg.textContent = "Salvando...";
      try {
        const regs = [];
        for (const arq of arqs){
          regs.push({ unidade_id: unidade.id, cidadao_id: c.id, profissional_id: usuario.id, descricao: desc,
            imagem: await reduzirImagem(arq, 1280, false), miniatura: await reduzirImagem(arq, 320, true) });
        }
        const { error: eIns } = await sb.from("fotos_cidadao").insert(regs);
        if (eIns) throw eIns;
        if (aqui()) prFotos(c);
      } catch(x){
        if (aqui()){ msg.className = "msg erro"; msg.textContent = "Erro: " + (x.message || "não consegui salvar a foto."); botao.disabled = false; }
      }
    };

    if ($("fo_sel")) $("fo_sel").onclick = () => { fotosSel = sel ? null : { cid: c.id, ids: new Set() }; desenharFotos(c); };
    if (sel){
      $("fo_todas").onclick = () => { if (n === data.length) sel.ids.clear(); else data.forEach(f => sel.ids.add(String(f.id))); desenharFotos(c); };
      $("fo_baixar").onclick = () => gerarPdfFotos(c, [...sel.ids], false);
      $("fo_enviar").onclick = () => gerarPdfFotos(c, [...sel.ids], true);
      $("fo_apagar").onclick = () => excluirFotos([...sel.ids], c);
    }
    el?.querySelectorAll("[data-foto]").forEach(d => d.onclick = () => {
      if (sel){ const id = String(d.dataset.foto); sel.ids.has(id) ? sel.ids.delete(id) : sel.ids.add(id); return desenharFotos(c); }
      abrirFotoPaciente(d.dataset.foto, c);
    });
    el?.querySelectorAll("[data-menu]").forEach(b => b.onclick = ev => { ev.stopPropagation(); abrirJanelaFoto(b.dataset.menu, c); });
  }

  // Janela flutuante dos três pontinhos: mostra a foto, deixa editar a descrição ou excluir
  function abrirJanelaFoto(id, c){
    const f = fotosLista.find(x => String(x.id) === id); if (!f) return;
    abrirModal(`<div style="display:flex;gap:14px;align-items:flex-start">
        <img src="${f.miniatura}" alt="" style="width:120px;height:120px;object-fit:cover;border-radius:12px;flex:none">
        <div style="flex:1;min-width:0">
          <label style="display:block;font-size:12px;color:var(--suave);margin-bottom:6px">Descrição</label>
          <input id="fj_desc" value="${esc(f.descricao || "")}" maxlength="80" placeholder="Descrição (opcional)" style="width:100%">
          <div class="sub" style="margin-top:6px">${new Date(f.criado_em).toLocaleDateString("pt-BR")}</div>
        </div></div>
      <div class="msg erro" id="fj_erro"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px">
        ${podeMexerFoto(f) ? `<button class="sec" id="fj_excluir" style="color:var(--erro)">Excluir foto</button>` : "<span></span>"}
        <div style="display:flex;gap:8px"><button class="sec" onclick="fecharModal()">Fechar</button><button id="fj_salvar">Salvar descrição</button></div>
      </div>`);
    $("fj_desc").focus();
    $("fj_salvar").onclick = async () => {
      const desc = $("fj_desc").value.trim() || null;
      const { data: ok, error } = await sb.from("fotos_cidadao").update({ descricao: desc }).eq("id", f.id).select("id");
      if (error || !ok?.length){ $("fj_erro").textContent = "Erro: " + (error?.message || "sem permissão para alterar esta foto."); return; }
      f.descricao = desc; fecharModal();
      if (prontuarioId === c.id && prontuarioAba === "fotos") desenharFotos(c);
    };
    if ($("fj_excluir")) $("fj_excluir").onclick = () => { fecharModal(); excluirFotos([id], c); };
  }

  // Exclui uma ou várias fotos (só as de quem enviou, ou todas se for administrador)
  async function excluirFotos(ids, c){
    const pode = fotosLista.filter(f => ids.includes(String(f.id)) && podeMexerFoto(f)).map(f => String(f.id));
    if (!pode.length) return aviso("Só quem enviou a foto ou um administrador pode excluir.");
    const sobra = ids.length - pode.length;
    if (!await confirmar(`Excluir ${pode.length} foto${pode.length === 1 ? "" : "s"} do prontuário? Não dá para desfazer.`)) return;
    const { data: feitas, error } = await sb.from("fotos_cidadao").delete().in("id", pode).select("id");
    if (error) return aviso("Erro: " + error.message);
    const apagadas = new Set((feitas || []).map(x => String(x.id)));
    fotosLista = fotosLista.filter(f => !apagadas.has(String(f.id)));
    if (fotosSel && fotosSel.cid === c.id) pode.forEach(id => fotosSel.ids.delete(id));
    if (prontuarioId === c.id && prontuarioAba === "fotos") desenharFotos(c);
    if (apagadas.size < pode.length) aviso("Algumas fotos não foram excluídas (sem permissão).");
    else if (sobra) aviso(`${sobra} foto(s) não excluída(s): só quem enviou ou administrador pode excluir.`);
  }

  // PDF feito no próprio navegador: uma foto por página A4, com legenda (descrição e data)
  async function fotoParaPagina(src, legenda){
    const img = await carregarImagem(src);
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const jpg = await new Promise(r => cv.toBlob(r, "image/jpeg", .88));
    return { jpg: new Uint8Array(await jpg.arrayBuffer()), w: cv.width, h: cv.height, legenda };
  }

  function montarPdf(paginas){
    const W = 595, H = 842, M = 36;                       // A4 em pontos
    const txt = s => String(s).replace(/[^\x00-\xff]/g, "?").replace(/[\\()]/g, m => "\\" + m);
    const partes = [], offs = [], pos = { n: 0 };
    const add = x => { partes.push(x); pos.n += x.length; };
    const obj = (id, corpo) => { offs[id] = pos.n; add(`${id} 0 obj\n${corpo}\nendobj\n`); };
    add("%PDF-1.4\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, `<< /Type /Pages /Kids [${paginas.map((_, i) => `${4 + 3 * i} 0 R`).join(" ")}] /Count ${paginas.length} >>`);
    obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    paginas.forEach((p, i) => {
      const pg = 4 + 3 * i, ct = pg + 1, im = pg + 2;
      const s = Math.min((W - 2 * M) / p.w, (H - 2 * M - 40) / p.h), dw = p.w * s, dh = p.h * s;
      const x = (W - dw) / 2, y = H - M - dh;
      const cont = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im1 Do Q\nBT /F1 10 Tf ${M} ${(y - 16).toFixed(2)} Td (${txt(p.legenda)}) Tj ET`;
      obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R >> /XObject << /Im1 ${im} 0 R >> >> /Contents ${ct} 0 R >>`);
      obj(ct, `<< /Length ${cont.length} >>\nstream\n${cont}\nendstream`);
      offs[im] = pos.n;
      add(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>\nstream\n`);
      add(p.jpg);
      add("\nendstream\nendobj\n");
    });
    const xref = pos.n;
    let tab = `xref\n0 ${offs.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < offs.length; i++) tab += String(offs[i]).padStart(10, "0") + " 00000 n \n";
    add(tab);
    add(`trailer\n<< /Size ${offs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(partes.reduce((s, x) => s + x.length, 0));
    let o = 0;
    for (const x of partes){
      if (typeof x === "string"){ for (let i = 0; i < x.length; i++) out[o++] = x.charCodeAt(i); }
      else { out.set(x, o); o += x.length; }
    }
    return new Blob([out], { type: "application/pdf" });
  }

  function baixarArquivo(blob, nome){
    const a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // Enviar: abre o compartilhar do aparelho; onde não houver, baixa o arquivo
  async function enviarArquivo(blob, nome){
    const arq = new File([blob], nome, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [arq] })){
      try { await navigator.share({ files: [arq], title: nome }); }
      catch(e){ if (e.name !== "AbortError") throw e; }
      return;
    }
    baixarArquivo(blob, nome);
    aviso("Este aparelho não envia o arquivo por aqui: o PDF foi baixado.");
  }

  async function gerarPdfFotos(c, ids, enviar){
    if (!ids.length) return;
    document.querySelectorAll(".foto-barra button").forEach(b => b.disabled = true);
    const msg = $("fo_msg"); if (msg){ msg.className = "msg"; msg.textContent = "Montando o PDF..."; }
    try {
      const { data, error } = await sb.from("fotos_cidadao").select("imagem, descricao, criado_em")
        .in("id", ids).order("criado_em", { ascending: true });
      if (error) throw error;
      const paginas = [];
      for (const f of data) paginas.push(await fotoParaPagina(f.imagem, `${f.descricao || "Sem descrição"} - ${new Date(f.criado_em).toLocaleDateString("pt-BR")}`));
      const blob = montarPdf(paginas), nome = `Fotos - ${nomeCid(c)}.pdf`.replace(/[\\/:*?"<>|]/g, "");
      if (enviar) await enviarArquivo(blob, nome); else baixarArquivo(blob, nome);
      if (prontuarioId === c.id && prontuarioAba === "fotos") desenharFotos(c);
    } catch(x){
      if (prontuarioId === c.id && prontuarioAba === "fotos"){
        const m = $("fo_msg"); if (m){ m.className = "msg erro"; m.textContent = "Erro: " + (x.message || "não consegui montar o PDF."); }
        document.querySelectorAll(".foto-barra button").forEach(b => b.disabled = false);
      }
    }
  }

  // Foto grande, com data, descrição e quem enviou. Excluir: só quem enviou ou administrador.
  async function abrirFotoPaciente(id, c){
    const { data: f, error } = await sb.from("fotos_cidadao").select("imagem, descricao, criado_em, profissional_id, profissionais(nome)")
      .eq("id", id).single();
    if (error) return aviso("Não consegui abrir a foto.");
    const podeExcluir = podeMexerFoto(f);
    abrirModal(`<div style="text-align:center"><img id="fo_grande" src="${f.imagem}" alt="" title="Ampliar" style="max-width:100%;max-height:68vh;border-radius:12px;cursor:zoom-in"></div>
      <div style="margin-top:12px"><b>${esc(f.descricao || "Sem descrição")}</b>
      <div class="sub">${new Date(f.criado_em).toLocaleDateString("pt-BR")}${f.profissionais ? " · " + esc(f.profissionais.nome) : ""}</div></div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:8px">
        ${podeExcluir ? `<button class="sec" id="fo_excluir">Excluir</button>` : "<span></span>"}
        <span style="display:flex;gap:8px"><button id="fo_ver">Visualizar</button><button class="sec" onclick="fecharModal()">Fechar</button></span></div>`, true);
    if ($("fo_excluir")) $("fo_excluir").onclick = () => { fecharModal(); excluirFotos([id], c); };
    $("fo_ver").onclick = $("fo_grande").onclick = () => verFotosPaciente(f, id, f.imagem);
  }

  // Orçamentos do paciente (abrir o plano para montar um novo)
  async function prOrcamentos(c){
    prCorpo(`<div class="bloco doc-bloco"><h4><span>Orçamentos</span><button id="pr_plano">Plano e orçamento</button></h4>
      <div data-orc-cid="${c.id}"><div class="nada">Carregando...</div></div></div>`);
    $("pr_plano").onclick = () => abrirPlanoPaciente(c.id, () => { abrirAba("cidadaos", false); abrirProntuario(c.id, "orc"); });
    carregarOrcamentos(c.id);
  }

  // Pagamentos: por enquanto, os tratamentos fechados (contratos)
  async function prPagamentos(c){
    const { data, error } = await sb.from("orcamentos").select("id, numero, status, total, entrada, decidido_em, criado_em, itens")
      .eq("cidadao_id", c.id).eq("status", "Aprovado").order("decidido_em", { ascending: false });
    if (prontuarioId !== c.id) return;
    if (error) return prCorpo(`<div class="vazio">Erro: ${esc(error.message)}</div>`);
    const total = data.reduce((s, o) => s + (+o.total || 0), 0), entrada = data.reduce((s, o) => s + (+o.entrada || 0), 0);
    prCorpo(`${data.length ? `<div class="kpis pr-kpis">
        <div class="kpi" style="--c:var(--azul)"><span>Tratamentos fechados</span><b>${fmtR(total)}</b></div>
        <div class="kpi" style="--c:var(--ok)"><span>Entradas combinadas</span><b>${fmtR(entrada)}</b></div></div>` : ""}
      <div class="bloco doc-bloco" style="margin-top:12px"><h4><span>${titQtd("Tratamentos fechados", data.length)}</span></h4>${data.length ? data.map(o => `<div class="linha"><div class="grow">
          <a class="orc-nome" href="#" data-ppdf="${o.id}">Orçamento ${nOrc(o.numero)} · ${fmtR(o.total)}</a>
          <small>Fechado em ${new Date(o.decidido_em || o.criado_em).toLocaleDateString("pt-BR")} · ${(o.itens || []).length} procedimento(s)${o.entrada > 0 ? " · entrada " + fmtR(o.entrada) : ""}</small></div></div>`).join("")
        : '<div class="nada">Nenhum tratamento fechado.</div>'}</div>`)
      ?.querySelectorAll("[data-ppdf]").forEach(a => a.onclick = async e => { e.preventDefault();
        const { data: o } = await sb.from("orcamentos").select("*").eq("id", a.dataset.ppdf).single(); if (o) imprimirOrcamento(o); });
  }

  // Agendamentos: futuros e passados, com as faltas
  async function prAgendamentos(c){
    const { data, error } = await sb.from("agendamentos").select("id, data, hora, duracao_min, tipo, status, profissional_id")
      .eq("cidadao_id", c.id).order("data", { ascending: false }).order("hora", { ascending: false }).limit(100);
    if (prontuarioId !== c.id) return;
    if (error) return prCorpo(`<div class="vazio">Erro: ${esc(error.message)}</div>`);
    const hoje = hojeISO(), fut = data.filter(a => a.data >= hoje).reverse(), pas = data.filter(a => a.data < hoje);
    const faltas = data.filter(a => a.status === "Faltou").length;
    const item = a => `<div class="linha"><div class="grow"><b>${DIAS_CURTO[diaSemana(a.data)]} ${dataBR(a.data)} · ${horaHM(a.hora)}</b>
      <small>${esc([a.tipo, nomeColega(a.profissional_id)].filter(Boolean).join(" · "))}</small></div>
      <span class="st ${classeStatus(a.status)}">${esc(a.status === "Cancelado" ? "Desmarcado" : rotuloAg(a.status))}</span></div>`;
    prCorpo(`<div class="fr-grade">
      <div class="bloco"><h4><span>${titQtd("Próximas", fut.length)}</span></h4>${fut.length ? fut.map(item).join("") : '<div class="nada">Nenhuma consulta marcada.</div>'}</div>
      <div class="bloco"><h4><span>${titQtd("Anteriores", pas.length)}${faltas ? ` · ${faltas} falta${faltas === 1 ? "" : "s"}` : ""}</span></h4>${pas.length ? pas.map(item).join("") : '<div class="nada">Nenhuma consulta anterior.</div>'}</div></div>`);
  }

  async function removerItem(tipo, id){
    const cfg = {
      alergia:     ["alergias", { ativo:false }, "Remover esta alergia?"],
      problema:    ["problemas", { situacao:"Resolvido" }, "Marcar este problema como resolvido?"],
      medicamento: ["medicamentos_uso", { ativo:false }, "O paciente parou de usar este medicamento?"]
    }[tipo];
    if (!await confirmar(cfg[2])) return;
    const { error } = await sb.from(cfg[0]).update(cfg[1]).eq("id", id);
    if (error){ alert("Erro: " + error.message); return; }
    abrirProntuario(prontuarioId);
  }

  function modalItem({ titulo, rapidos, campos, salvar }){
    abrirModal(`<h3>${titulo}</h3>
      ${rapidos.length ? `<div class="sub">Toque numa opção pronta ou digite</div><div class="rapidos">${rapidos.map((r,i) => `<button type="button" data-i="${i}">${esc(Array.isArray(r) ? r[0] : r)}</button>`).join("")}</div>` : ""}
      ${campos}
      <div id="it_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button id="it_salvar">Salvar</button></div>`);
    return {
      aoEscolher(fn){ $("modal").querySelectorAll(".rapidos button").forEach(b => b.onclick = () => fn(rapidos[b.dataset.i])); },
      ligar(){ setTimeout(() => $("modal").querySelector("input")?.focus(), 50);
        $("it_salvar").onclick = async () => {
          const r = salvar();
          if (typeof r === "string"){ $("it_msg").className = "msg erro"; $("it_msg").textContent = r; return; }
          $("it_salvar").disabled = true;
          const { error } = await sb.from(r.tabela).insert({ ...r.dados, cidadao_id: prontuarioId, unidade_id: unidade.id });
          if (error){ $("it_salvar").disabled = false; $("it_msg").className = "msg erro"; $("it_msg").textContent = "Erro: " + error.message; return; }
          fecharModal(); abrirProntuario(prontuarioId);
        }; }
    };
  }

  function addAlergia(){
    const m = modalItem({ titulo: "Nova alergia", rapidos: ALERGIAS_RAPIDAS,
      campos: `<label class="obrig">Substância</label><input id="al_sub">
        <div class="grade"><div><label>Categoria</label><select id="al_cat">
          <option>Medicamento</option><option>Alimento</option><option>Látex / material</option><option>Ambiental</option><option>Outro</option></select></div>
          <div><label>Criticidade</label><select id="al_cri"><option>Alta</option><option>Baixa</option></select></div></div>
        <label>Reação</label><input id="al_rea" placeholder="Ex.: urticária, falta de ar">`,
      salvar: () => { const s = $("al_sub").value.trim(); if (!s) return "Informe a substância.";
        return { tabela: "alergias", dados: { substancia: s, categoria: $("al_cat").value, criticidade: $("al_cri").value, reacao: $("al_rea").value.trim() || null } }; } });
    m.aoEscolher(r => { $("al_sub").value = r; $("al_cat").value = ["Látex","Iodo"].includes(r) ? (r === "Látex" ? "Látex / material" : "Outro") : "Medicamento"; });
    m.ligar();
  }

  function addProblema(){
    const m = modalItem({ titulo: "Novo problema ou condição", rapidos: PROBLEMAS_RAPIDOS,
      campos: `<label class="obrig">Problema / condição</label><input id="pr_desc">
        <div class="grade"><div><label>Código CID-10 / CIAP-2</label><input id="pr_cod" placeholder="Opcional"></div>
          <div><label>Situação</label><select id="pr_sit"><option>Ativo</option><option>Latente</option></select></div>
          <div><label>Desde</label><input id="pr_ini" type="date"></div></div>
        <label class="chk"><input type="checkbox" id="pr_at" checked> Exige atenção no atendimento odontológico (aparece em destaque)</label>`,
      salvar: () => { const d = $("pr_desc").value.trim(); if (!d) return "Informe o problema.";
        return { tabela: "problemas", dados: { descricao: d, codigo: $("pr_cod").value.trim() || null, situacao: $("pr_sit").value,
          inicio: $("pr_ini").value || null, atencao: $("pr_at").checked } }; } });
    m.aoEscolher(r => { $("pr_desc").value = r; $("pr_at").checked = r !== "Tabagismo"; });
    m.ligar();
  }

  function addMedicamento(){
    const m = modalItem({ titulo: "Medicamento em uso", rapidos: MEDS_RAPIDOS,
      campos: `<label class="obrig">Medicamento</label><input id="me_nome" placeholder="Nome e dose">
        <label>Como usa</label><input id="me_pos" placeholder="Ex.: 1 comprimido de manhã">
        <label class="chk"><input type="checkbox" id="me_at"> Exige atenção no atendimento odontológico (anticoagulante, bisfosfonato…)</label>`,
      salvar: () => { const n = $("me_nome").value.trim(); if (!n) return "Informe o medicamento.";
        return { tabela: "medicamentos_uso", dados: { nome: n, posologia: $("me_pos").value.trim() || null, atencao: $("me_at").checked } }; } });
    m.aoEscolher(r => { $("me_nome").value = r[0]; $("me_at").checked = r[1]; });
    m.ligar();
  }

  // versão compacta para o atendimento: uma linha só (alergias em vermelho, atenção em laranja)
  function htmlAlertasCompacto(alergias, problemas, meds){
    const at = [...problemas.filter(p => p.atencao && p.situacao === "Ativo").map(p => p.descricao), ...meds.filter(m => m.atencao).map(m => "Usa " + m.nome)];
    if (!alergias.length && !at.length) return "";
    return `<div class="alertas-linha">${alergias.length ? `<span class="al-v">⚠ Alergia: ${alergias.map(a => esc(a.substancia) + (a.criticidade === "Alta" ? " (alta)" : "")).join(", ")}</span>` : ""}
      ${at.length ? `<span class="al-l">● ${at.map(esc).join(" · ")}</span>` : ""}</div>`;
  }
  function htmlAlertas(alergias, problemas, meds){
    const a = alergias.length
      ? `<div class="alerta vermelho"><span class="rot">⚠ Alergias</span><div class="chips">${alergias.map(x =>
          `<span class="chip">${esc(x.substancia)}${x.criticidade === "Alta" ? " · ALTA" : ""}</span>`).join("")}</div></div>`
      : `<div class="alerta neutro"><span class="rot">Alergias</span>Nenhuma alergia registrada</div>`;
    const at = [...problemas.filter(p => p.atencao && p.situacao === "Ativo").map(p => p.descricao),
                ...meds.filter(m => m.atencao).map(m => "Usa " + m.nome)];
    const b = at.length
      ? `<div class="alerta laranja"><span class="rot">● Atenção</span><div class="chips">${at.map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div></div>` : "";
    return [a, b];
  }

  // ================= ATENDIMENTO (SOAP) =================
  const SOAP_RAPIDOS = {
    subjetivo: ["Dor espontânea","Dor ao frio","Dor ao quente","Dor ao mastigar","Sensibilidade","Sangramento ao escovar",
      "Mau hálito","Dente mole","Inchaço no rosto","Dente quebrado","Ferida na boca","Prótese machucando","Quer fazer limpeza","Sem queixas"],
    objetivo: ["Lesão de cárie visível","Placa bacteriana visível","Cálculo dentário","Gengiva edemaciada","Sangramento à sondagem",
      "Mobilidade dentária","Fístula","Edema / aumento de volume","Teste de percussão positivo","Fratura dentária",
      "Lesão em mucosa","Resto radicular","Mucosa sem alterações"],
    avaliacao: ["Cárie dentária (K02)","Gengivite (K05.1)","Periodontite (K05.3)","Pulpite (K04.0)","Necrose pulpar (K04.1)",
      "Abscesso periapical (K04.7)","Pericoronarite (K05.2)","Fratura dentária (S02.5)","Hipersensibilidade dentinária (K03.8)",
      "Estomatite / afta (K12.0)","Edentulismo (K08.1)"],
    plano: ["Orientação de higiene bucal","Profilaxia","Aplicação tópica de flúor","Raspagem supragengival","Restauração",
      "Pulpotomia / acesso endodôntico","Exodontia","Drenagem de abscesso","Prescrição medicamentosa","Solicitar radiografia",
      "Encaminhar ao CEO","Retorno em 7 dias","Retorno em 30 dias"]
  };
  const VIGILANCIA = ["Abscesso dentoalveolar","Alteração em tecidos moles","Dor de dente","Fendas ou fissuras labiopalatais",
    "Fluorose dentária moderada ou severa","Traumatismo dentoalveolar","Não identificado"];
  const FORNECIMENTO = ["Escova dental","Creme dental","Fio dental"];
  // Condutas do PEC (pode marcar mais de uma)
  const CONDUTAS = ["Retorno para consulta agendada","Agendamento para outros profissionais AB","Agendamento para eMulti",
    "Agendamento para grupos","Tratamento concluído","Alta do episódio"];
  const PRIMEIRA = "Primeira consulta odontológica programática";
  const condutasDe = a => (a.condutas && a.condutas.length) ? a.condutas : (a.conduta ? [a.conduta] : []);

  // Situação do tratamento programado do cidadão (regras do PEC para 1ª consulta / tratamento concluído)
  function situacaoTratamento(hist){
    hist = hist.filter(a => a.fim);
    const conc = hist.filter(a => condutasDe(a).includes("Tratamento concluído")).map(a => a.fim).sort().pop() || null;
    const prim = hist.filter(a => a.tipo_consulta === PRIMEIRA).map(a => a.fim).sort().pop() || null;
    const ult = hist.map(a => a.fim).sort().pop() || null;
    const aberto = !!prim && (!conc || conc < prim);
    const dias = t => t ? (Date.now() - new Date(t)) / 864e5 : Infinity;
    let bloqueioPrimeira = null;
    if (conc && dias(conc) < 365) bloqueioPrimeira = `O tratamento foi concluído em ${new Date(conc).toLocaleDateString("pt-BR")}. Pelo PEC, uma nova 1ª consulta programática só pode ser registrada 12 meses depois — use "Consulta de manutenção".`;
    else if (aberto && dias(ult) < 182) bloqueioPrimeira = `Há um tratamento em andamento (1ª consulta em ${new Date(prim).toLocaleDateString("pt-BR")}). Use "Consulta de retorno". Uma nova 1ª consulta só depois de 6 meses sem atendimento (abandono).`;
    return { aberto, bloqueioPrimeira, conc, prim };
  }

  let atendAtual = null;   // { atendimento, fila }

  async function abrirAtendimento(f){
    abrirAba("atendimento");
    const tela = $("abaAtendimento");
    tela.innerHTML = '<div class="vazio">Abrindo atendimento...</div>';

    // atendimento em andamento dessa passagem na fila? senão, cria
    let { data: at, error } = await sb.from("atendimentos").select("*")
      .eq("fila_id", f.id).eq("status", "Em andamento").maybeSingle();
    if (error){ tela.innerHTML = `<div class="vazio">Erro: ${esc(error.message)}</div>`; return; }

    const [ale, pro, med, esc_, cid, histAt] = await Promise.all([
      sb.from("alergias").select("substancia, criticidade").eq("cidadao_id", f.cidadao_id).eq("ativo", true),
      sb.from("problemas").select("descricao, atencao, situacao").eq("cidadao_id", f.cidadao_id).neq("situacao", "Resolvido"),
      sb.from("medicamentos_uso").select("nome, atencao").eq("cidadao_id", f.cidadao_id).eq("ativo", true),
      sb.from("escutas_iniciais").select("motivo, descricao, risco, pa_sistolica, pa_diastolica, temperatura, glicemia, realizada_em")
        .eq("fila_id", f.id).order("realizada_em", { ascending:false }).limit(1),
      sb.from("cidadaos").select("nome, nome_social, data_nascimento, sexo, cpf, cns").eq("id", f.cidadao_id).single(),
      sb.from("atendimentos").select("id, tipo_consulta, conduta, condutas, fim").eq("cidadao_id", f.cidadao_id).eq("status", "Finalizado")
    ]);

    if (!at){
      const gestante = (pro.data || []).some(p => /gestant/i.test(p.descricao) && p.situacao === "Ativo");
      const escuta = esc_.data?.[0];
      const novo = {
        unidade_id: unidade.id, cidadao_id: f.cidadao_id, fila_id: f.id,
        tipo_atendimento: f.origem === "Agendado" ? "Consulta agendada" : (f.risco === "Alto" ? "Urgência" : "Demanda espontânea"),
        gestante,
        subjetivo: escuta ? [escuta.motivo, escuta.descricao].filter(Boolean).join(": ") : (f.observacao || null)
      };
      const r = await sb.from("atendimentos").insert(novo).select().single();
      if (r.error){ tela.innerHTML = `<div class="vazio">Erro ao abrir: ${esc(r.error.message)}</div>`; return; }
      at = r.data;
    }
    const situacao = situacaoTratamento(histAt.data || []);
    atendAtual = { at, f, situacao };

    const c = cid.data || f.cidadaos || {};
    const [alA, alB] = htmlAlertas(ale.data || [], pro.data || [], med.data || []);
    const e = esc_.data?.[0];
    const resumoEscuta = e ? `<div class="bloco" style="margin-top:10px"><h4><span>Escuta inicial de hoje</span>
        <span class="risco r-${e.risco.replace(/\s+/g,"-")}" style="flex:none">${esc(e.risco)}</span></h4>
        <div style="font-size:13px"><b>${esc(e.motivo)}</b>${e.descricao ? " · " + esc(e.descricao) : ""}</div>
        <div class="nada">${[e.pa_sistolica ? "PA " + e.pa_sistolica + "/" + e.pa_diastolica : "", e.temperatura ? "Temp. " + String(e.temperatura).replace(".", ",") + " °C" : "",
          e.glicemia ? "Glicemia " + e.glicemia : ""].filter(Boolean).join(" · ") || "Sem sinais vitais"}</div></div>` : "";

    const campoSoap = (k, letra, titulo, dica) => `
      <div class="bloco" style="margin-top:10px"><h4><span>${letra} · ${titulo}</span></h4>
        <textarea id="so_${k}" rows="3" placeholder="${dica}">${esc(at[k] || "")}</textarea>
        <div class="rapidos">${SOAP_RAPIDOS[k].map(t => `<button type="button" data-k="${k}">${esc(t)}</button>`).join("")}</div></div>`;
    const marcas = (nome, lista, sel) => `<div class="rapidos" style="margin-top:4px">${lista.map(v =>
      `<label class="chk" style="margin:0;background:#F1F5F5;border-radius:20px;padding:5px 11px;color:var(--texto)">
        <input type="checkbox" name="${nome}" value="${esc(v)}" ${sel.includes(v) ? "checked" : ""}> ${esc(v)}</label>`).join("")}</div>`;

    tela.innerHTML = `
      <div class="barra"><h2>Atendimento odontológico</h2>
        <button class="sec" id="at_plano">Plano e orçamento</button>
        <button class="sec" id="at_folha">Prontuário</button>
        <button class="sec" id="at_voltar">Voltar à fila</button></div>

      <div class="fr-topo">
        <div class="avatar">${esc(iniciais(nomeCid(c)))}</div>
        <div class="quem"><b>${esc(nomeCid(c))}</b>
          <span>${esc(idade(c.data_nascimento))} · ${esc(c.sexo || "")} · início ${horaDe(at.inicio)}</span></div>
      </div>
      ${htmlAlertasCompacto(ale.data || [], pro.data || [], med.data || [])}${resumoEscuta}

      <div class="bloco" style="margin-top:10px">
        <div class="grade">
          <div><label>Tipo de atendimento</label><select id="at_tipo">${["Consulta agendada","Demanda espontânea","Urgência","Escuta inicial / orientação"]
            .map(t => `<option ${at.tipo_atendimento === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div><label>Tipo de consulta</label><select id="at_cons"><option value=""></option>${["Primeira consulta odontológica programática","Consulta de retorno","Consulta de manutenção"]
            .map(t => `<option ${at.tipo_consulta === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        </div>
        <label class="chk"><input type="checkbox" id="at_gest" ${at.gestante ? "checked" : ""}> Gestante</label>
        <label class="chk"><input type="checkbox" id="at_nec" ${at.necessidades_especiais ? "checked" : ""}> Paciente com necessidades especiais</label>
      </div>

      <div class="bloco" style="margin-top:10px"><h4><span>Odontograma</span></h4><div id="at_odo"></div></div>

      ${campoSoap("subjetivo","S","Subjetivo","O que o paciente conta")}
      ${campoSoap("objetivo","O","Objetivo","O que você observa no exame")}
      ${campoSoap("avaliacao","A","Avaliação","Diagnóstico / problemas avaliados")}
      ${campoSoap("plano","P","Plano","O que foi feito e o que será feito")}

      <div class="bloco" style="margin-top:10px"><h4><span>Prescrição</span><button id="at_rx">+ Nova receita</button></h4>
        <div id="at_rx_lista"><div class="nada">Carregando...</div></div></div>

      <div class="bloco" style="margin-top:10px"><h4><span>Exames, atestados e encaminhamentos</span>
          <button class="sec" id="at_ex" style="margin-left:6px">+ Exame</button>
          <button class="sec" id="at_ate" style="margin-left:6px">+ Atestado</button>
          <button class="sec" id="at_enc" style="margin-left:6px">+ Encaminhamento</button></h4>
        <div id="at_docs_lista"><div class="nada">Carregando...</div></div></div>

      <div class="bloco" style="margin-top:10px"><h4><span>Vigilância em saúde bucal</span></h4>${marcas("vig", VIGILANCIA, at.vigilancia || [])}
        <label class="obrig" style="margin-top:14px">Necessidade de prótese inferior/superior</label>
        <div class="rapidos" style="margin-top:4px">${["Não avaliado","Não","Sim"].map(v => `<label class="chk" style="margin:0;background:#F1F5F5;border-radius:20px;padding:5px 11px;color:var(--texto)">
          <input type="radio" name="at_prot" value="${v}" ${at.necessidade_protese === v ? "checked" : ""}> ${v}</label>`).join("")}</div>
        <div class="nada" style="margin-top:4px">Se "Sim", detalhe no Plano se é parcial ou total, superior e/ou inferior.</div></div>
      <div class="bloco" style="margin-top:10px"><h4><span>Fornecimento</span></h4>${marcas("forn", FORNECIMENTO, at.fornecimento || [])}</div>

      <div class="bloco" style="margin-top:10px"><h4><span>Desfecho</span></h4>
        <label class="obrig">Conduta</label>
        <div class="grade" id="at_conds" style="grid-template-columns:1fr 1fr;gap:2px 14px">${CONDUTAS.map(t => `<label class="chk" style="margin:4px 0">
          <input type="checkbox" name="cond" value="${t}" ${condutasDe(at).includes(t) ? "checked" : ""}> <span>${t}</span></label>`).join("")}</div>
        <div id="at_cond_dica" class="nada" style="margin-top:4px"></div>
        <label>Observação</label><input id="at_obs" value="${esc(at.observacao || "")}">
        <div id="at_msg" class="msg"></div>
        <div class="acoes">
          <button class="sec" id="at_salvar">Salvar rascunho</button>
          <button class="verde" id="at_finalizar">Finalizar atendimento</button></div>
      </div>`;

    // atalhos: toque na frase pronta e ela entra no texto
    tela.querySelectorAll(".rapidos button[data-k]").forEach(b => b.onclick = () => {
      const ta = $("so_" + b.dataset.k), t = b.textContent;
      ta.value = ta.value.trim() ? ta.value.trim().replace(/[.;,]$/, "") + "; " + t : t;
      ta.focus();
    });
    $("at_plano").onclick = async () => { await salvarAtendimento(false);
      abrirPlanoPaciente(f.cidadao_id, () => { abrirAba("atendimento", false);
        montarOdontograma($("at_odo"), f.cidadao_id, { editavel: true, atendimentoId: at.id, dataNasc: c.data_nascimento }); }); };
    $("at_folha").onclick = async () => { await salvarAtendimento(false); irProntuario(f.cidadao_id, { aba: "atendimento", rotulo: "o atendimento" }); };
    $("at_voltar").onclick = async () => { await salvarAtendimento(false); abrirAba(voltarAtend); };
    $("at_salvar").onclick = () => salvarAtendimento(false, true);
    montarOdontograma($("at_odo"), f.cidadao_id, { editavel: true, atendimentoId: at.id, dataNasc: c.data_nascimento });
    $("at_rx").onclick = () => novaReceita(at, c, () => ({ alergias: ale.data || [], problemas: pro.data || [],
      meds: med.data || [], gestante: $("at_gest").checked }));
    carregarReceitas(at, f.cidadao_id);
    const atAgora = () => ({ ...at, avaliacao: $("so_avaliacao").value.trim(), plano: $("so_plano").value.trim() });
    const ctxPac = () => ({ alergias: ale.data || [], problemas: pro.data || [], meds: med.data || [] });
    $("at_ex").onclick = () => novoExame(atAgora(), c);
    $("at_ate").onclick = () => novoAtestado(atAgora(), c);
    $("at_enc").onclick = () => novoEncaminhamento(atAgora(), c, ctxPac);
    carregarDocumentos(at);
    $("at_finalizar").onclick = () => salvarAtendimento(true);
    // regras do PEC para a conduta
    const regras = () => {
      const tc = $("at_cons").value, conclui = tela.querySelector('input[name="cond"][value="Tratamento concluído"]'),
            alta = tela.querySelector('input[name="cond"][value="Alta do episódio"]');
      const podeConcluir = situacao.aberto || tc === PRIMEIRA, podeAlta = !tc;
      conclui.disabled = !podeConcluir; if (!podeConcluir) conclui.checked = false;
      alta.disabled = !podeAlta; if (!podeAlta) alta.checked = false;
      conclui.parentElement.style.opacity = podeConcluir ? 1 : .45; alta.parentElement.style.opacity = podeAlta ? 1 : .45;
      const dicas = [];
      if (!podeConcluir) dicas.push("“Tratamento concluído” só aparece quando há 1ª consulta programática (plano de tratamento) em aberto.");
      if (!podeAlta) dicas.push("“Alta do episódio” é para atendimento eventual (urgência/demanda espontânea) sem tipo de consulta programada.");
      if (tc === PRIMEIRA && situacao.bloqueioPrimeira) dicas.push("⚠ " + situacao.bloqueioPrimeira);
      $("at_cond_dica").innerHTML = dicas.map(esc).join("<br>");
    };
    $("at_cons").onchange = regras; $("at_tipo").onchange = regras;
    tela.querySelectorAll('input[name="cond"]').forEach(c => c.onchange = () => {
      if (c.checked && c.value === "Tratamento concluído") tela.querySelector('input[name="cond"][value="Alta do episódio"]').checked = false;
      if (c.checked && c.value === "Alta do episódio") tela.querySelector('input[name="cond"][value="Tratamento concluído"]').checked = false;
    });
    regras();
  }

  async function salvarAtendimento(finalizar, avisar){
    if (!atendAtual) return true;
    const { at, f } = atendAtual;
    const msg = (t, ok) => { $("at_msg").className = "msg " + (ok ? "" : "erro"); $("at_msg").textContent = t; };
    const marcados = n => [...document.querySelectorAll(`input[name="${n}"]:checked`)].map(i => i.value);
    const d = {
      tipo_atendimento: $("at_tipo").value, tipo_consulta: $("at_cons").value || null,
      gestante: $("at_gest").checked, necessidades_especiais: $("at_nec").checked,
      subjetivo: $("so_subjetivo").value.trim() || null, objetivo: $("so_objetivo").value.trim() || null,
      avaliacao: $("so_avaliacao").value.trim() || null, plano: $("so_plano").value.trim() || null,
      vigilancia: marcados("vig"), fornecimento: marcados("forn"),
      condutas: marcados("cond"), conduta: null, observacao: $("at_obs").value.trim() || null,
      necessidade_protese: document.querySelector('input[name="at_prot"]:checked')?.value || null
    };
    if (finalizar){
      if (!d.avaliacao && !d.plano) return msg("Preencha pelo menos a Avaliação ou o Plano antes de finalizar.");
      if (!d.necessidade_protese) return msg("Informe a necessidade de prótese (não avaliado, não ou sim).");
      if (!d.condutas.length) return msg("Marque pelo menos uma conduta antes de finalizar.");
      if (d.tipo_consulta === PRIMEIRA && atendAtual.situacao.bloqueioPrimeira) return msg(atendAtual.situacao.bloqueioPrimeira);
      if (!d.vigilancia.length) d.vigilancia = ["Não identificado"];
      $("at_msg").textContent = "";
      const imprimir = await resumoFinalizar(at, d);
      if (imprimir === null) return;
      d.status = "Finalizado"; d.fim = new Date().toISOString();
      d._imprimir = imprimir;
    }
    const imprimirAoFinalizar = d._imprimir; delete d._imprimir;
    const { error } = await sb.from("atendimentos").update(d).eq("id", at.id);
    if (error){ msg("Erro ao salvar: " + error.message); return false; }

    if (finalizar){
      await sb.from("fila_atendimento").update({ status: "Atendido", fim: d.fim }).eq("id", f.id);
      if (f.agendamento_id) await sb.from("agendamentos").update({ status: "Atendido" }).eq("id", f.agendamento_id);
      await salvarHistoricoOdonto(at.cidadao_id, at.id);
      atendAtual = null;
      if (imprimirAoFinalizar) imprimirAtendimento(at.id);
      if (d.condutas.includes("Retorno para consulta agendada")){ alert("Atendimento finalizado. Agora marque o retorno na agenda."); abrirAba("agenda"); }
      else abrirAba(voltarAtend);
      return true;
    }
    if (avisar) msg("Rascunho salvo às " + new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}) + ".", true);
    return true;
  }

  // Resumo antes de finalizar (procedimentos e CIDs do atendimento, como no PEC). Devolve true/false (imprimir) ou null (voltar)
  async function resumoFinalizar(at, d){
    const { data: procs } = await sb.from("procedimentos_odonto").select("procedimento, dente, faces, local, local_detalhe")
      .eq("atendimento_id", at.id).eq("status", "Realizado");
    const cids = [...new Set(((d.avaliacao || "") + " " + (d.plano || "")).match(/\b[A-Z]\d{2}(\.\d{1,2})?\b/g) || [])];
    return new Promise(ok => {
      abrirModal(`<h3>Finalizar atendimento</h3><div class="sub">Confira antes de finalizar — depois não dá para editar.</div>
        <label>Tipo de consulta</label><div>${esc(d.tipo_consulta || "Não informado (atendimento eventual)")}</div>
        <label>Procedimentos clínicos realizados (${(procs || []).length})</label>
        <div>${(procs || []).length ? procs.map(p => `<div class="linha"><div class="grow"><b>${esc(p.procedimento)}</b><small>${esc(textoLocal(p))}</small></div></div>`).join("")
          : '<div class="nada">Nenhum procedimento registrado no odontograma.</div>'}</div>
        <label>CID-10 citados na avaliação/plano</label><div>${cids.length ? cids.map(esc).join(" · ") : '<span class="nada">Nenhum</span>'}</div>
        <label>Vigilância em saúde bucal</label><div>${d.vigilancia.map(esc).join(" · ")}</div>
        <label>Necessidade de prótese</label><div>${esc(d.necessidade_protese)}</div>
        <label>Conduta</label><div>${d.condutas.map(esc).join(" · ")}</div>
        <label class="chk" style="margin-top:14px"><input type="checkbox" id="rf_imp"> Imprimir atendimento ao finalizar</label>
        <div class="acoes"><button class="sec" id="rf_nao">Não, continuar aqui</button><button class="verde" id="rf_sim">Finalizar</button></div>`, true);
      $("rf_nao").onclick = () => { fecharModal(); ok(null); };
      $("rf_sim").onclick = () => { const imp = $("rf_imp").checked; fecharModal(); ok(imp); };
    });
  }

  async function imprimirAtendimento(atId){
    const { data: a } = await sb.from("atendimentos").select("*, profissionais(nome, conselho, registro_conselho, uf_conselho), cidadaos(nome, nome_social, data_nascimento, cns, cpf, sexo)").eq("id", atId).single();
    if (!a) return;
    const { data: procs } = await sb.from("procedimentos_odonto").select("procedimento, dente, faces, local, local_detalhe, descricao").eq("atendimento_id", atId).eq("status", "Realizado");
    const c = a.cidadaos, p = a.profissionais, br = t => esc(t || "—").replace(/\n/g, "<br>");
    const w = window.open("", "_blank", "width=820,height=1000");
    if (!w){ alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site."); return; }
    const bc = barraCabecalho("omni_at_id", !!p?.nome);
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atendimento odontológico</title>${estiloImpressao()}
      </head><body data-id="${bc.id}">${bc.html}
      ${cabDoc(p, new Date(a.fim || a.inicio).toLocaleString("pt-BR"))}
      <h1>ATENDIMENTO ODONTOLÓGICO</h1>
      <p><b>Paciente:</b> ${esc(nomeCid(c))} · ${esc(idade(c.data_nascimento))} · ${esc(c.sexo || "")}${c.cns ? " · CNS " + esc(c.cns) : ""}<br>
        <b>Tipo:</b> ${esc(a.tipo_atendimento)}${a.tipo_consulta ? " · " + esc(a.tipo_consulta) : ""}${a.gestante ? " · Gestante" : ""}${a.necessidades_especiais ? " · Necessidades especiais" : ""}</p>
      <h2>S · Subjetivo</h2><p>${br(a.subjetivo)}</p><h2>O · Objetivo</h2><p>${br(a.objetivo)}</p>
      <h2>A · Avaliação</h2><p>${br(a.avaliacao)}</p><p><b>Vigilância em saúde bucal:</b> ${esc((a.vigilancia || []).join(", ") || "—")}<br>
        <b>Necessidade de prótese:</b> ${esc(a.necessidade_protese || "—")}</p>
      <h2>P · Plano</h2><p>${br(a.plano)}</p>
      <p><b>Procedimentos realizados:</b><br>${(procs || []).map(x => "• " + esc(nomeImpresso(x.procedimento)) + " — " + esc(textoLocal(x)) + (x.descricao ? " (" + esc(x.descricao) + ")" : "")).join("<br>") || "—"}</p>
      <p><b>Fornecimento:</b> ${esc((a.fornecimento || []).join(", ") || "—")}<br><b>Conduta:</b> ${esc(condutasDe(a).join(", ") || "—")}</p>
      <div class="ass"><div></div>${esc(p?.nome || "")}<br>${regProf(p)}</div>
      ${bc.fim}</body></html>`);
    w.document.close();
  }

  // ================= ODONTOGRAMA =================
  // Faces no padrão do PEC: vermelho = não tratado, azul = tratado (os nomes antigos continuam valendo)
  const COR_FACE = { "Não tratado":"#D9534F", "Tratado":"#3A70C9",
    "Cárie":"#D9534F", "Restaurada":"#3A70C9", "Restauração insatisfatória":"#D9534F", "Selante":"#3A70C9" };
  const COR_PRETA = "#1F2A2E";
  COR_FACE["Insatisfatório"] = COR_PRETA; COR_FACE["Restauração insatisfatória"] = COR_PRETA;
  const FACE_VERMELHA = v => v === "Não tratado" || v === "Cárie";
  const FACE_PRETA = v => v === "Insatisfatório" || v === "Restauração insatisfatória";
  const FACE_A_TRATAR = v => FACE_VERMELHA(v) || FACE_PRETA(v);     // vermelho (a tratar) ou preto (refazer)
  // Estilo do odontograma: "PEC" = cores pintadas · "Acadêmico" = azul pintado; vermelho e preto só no contorno
  let estiloOdo = "PEC";
  const contorno = cor => estiloOdo === "Acadêmico" && !!cor && cor.toLowerCase() !== "#3a70c9";
  // cor do ✕ do dente ausente/extraído (no acadêmico: extraído = azul, ausente = preto)
  const corAusente = v => estiloOdo === "Acadêmico" ? (v.extraido ? "#3A70C9" : COR_PRETA) : "#7b8190";
  const estadoRaiz = rz => rz?.insatisfatorio ? "insat" : rz?.tratado ? "tratada" : "atratar";
  // Problemas/condições do dente — mesma lista do PEC
  const SIT_GRUPO1 = ["Ausente","Extraído","Hígido","Hígido selado","Prótese parcial removível","Prótese temporária","Incluso"];
  const SIT_GRUPO2 = ["Prótese coronária/unitária","Coroa","Implante","Pilar","Núcleo (pino)","Resto radicular","Retração gengival",
    "Cálculo dental","Extração indicada","Selante indicado","Fratura","Mancha branca ativa","Cariado","Restaurado","Cárie da raiz",
    "Restaurado com cárie","Raiz restaurada","Necessita de tratamento endodôntico","Possui lesão de furca",
    "Tratamento endodôntico realizado","Lesão de furca tratada"];
  // condições organizadas em grupos (o nome guardado não muda; só o rótulo fica mais curto)
  const GRUPOS_SIT = [
    ["Coroa", ["Hígido","Hígido selado","Cariado","Restaurado","Restaurado com cárie","Mancha branca ativa","Selante indicado","Fratura"]],
    ["Raiz e periodonto", ["Necessita de tratamento endodôntico","Tratamento endodôntico realizado","Cárie da raiz","Raiz restaurada",
      "Cálculo dental","Retração gengival","Possui lesão de furca","Lesão de furca tratada"]],
    ["Prótese e implante", ["Coroa","Prótese coronária/unitária","Prótese parcial removível","Prótese temporária","Implante","Pilar","Núcleo (pino)"]],
    ["Ausência e extração", ["Ausente","Extraído","Incluso","Resto radicular","Extração indicada"]]];
  const ROTULO_SIT = { "Necessita de tratamento endodôntico": "Necessita endodontia", "Tratamento endodôntico realizado": "Endodontia realizada",
    "Prótese coronária/unitária": "Prótese unitária", "Possui lesão de furca": "Lesão de furca", "Núcleo (pino)": "Núcleo / pino",
    "Restaurado com cárie": "Restaurado c/ cárie", "Prótese parcial removível": "PPR", "Mancha branca ativa": "Mancha branca",
    "Lesão de furca tratada": "Furca tratada", "Cálculo dental": "Cálculo", "Prótese temporária": "Prótese provisória" };
  const SIT_SO_PERMANENTE = ["Coroa","Pilar","Prótese parcial removível","Prótese coronária/unitária","Prótese temporária"];
  const SIT_EXCLUSIVAS = ["Ausente","Extraído","Incluso"];
  const DENTES_FURCA = [14,15,16,17,18,24,25,26,27,28,34,35,36,37,38,44,45,46,47,48];
  // sigla mostrada no dente e cor (vermelho = a tratar, azul = tratado/existente, cinza = informativo)
  const SIGLA = { "Hígido":["H","#6b7385"], "Hígido selado":["Hs","#3A70C9"], "Prótese parcial removível":["PPR","#3A70C9"],
    "Prótese temporária":["PT","#3A70C9"], "Incluso":["I","#6b7385"], "Prótese coronária/unitária":["PU","#3A70C9"],
    "Pilar":["P","#3A70C9"], "Núcleo (pino)":["N","#3A70C9"], "Retração gengival":["Rg","#D9534F"], "Cálculo dental":["Cd","#D9534F"],
    "Selante indicado":["Si","#D9534F"], "Mancha branca ativa":["M","#D9534F"], "Cariado":["C","#D9534F"], "Restaurado":["R","#3A70C9"],
    "Restaurado com cárie":["Rc","#D9534F"], "Raiz restaurada":["RzR","#3A70C9"], "Possui lesão de furca":["LF","#D9534F"],
    "Lesão de furca tratada":["LFt","#3A70C9"] };
  const RAIZ_TIPOS = ["Cárie de raiz","Endodontia","Implante","Núcleo"];

  // Traduz o registro de um dente (nomes novos e antigos) no que deve ser desenhado
  function visual(reg){
    const e = new Set(reg?.estados || []), has = (...k) => k.some(x => e.has(x)), rz = reg?.raiz;
    let raizCor = null;
    if (rz?.tipo && rz.insatisfatorio && rz.tipo !== "Implante") raizCor = COR_PRETA;
    else if (has("Tratamento endodôntico realizado","Canal realizado") || (rz?.tipo && rz.tratado && rz.tipo !== "Implante")) raizCor = "#3A70C9";
    else if (has("Necessita de tratamento endodôntico","Canal indicado","Cárie da raiz") || (rz?.tipo && rz.tipo !== "Implante")) raizCor = "#D9534F";
    return {
      ausente: has("Ausente","Extraído"), extraido: has("Extraído") && !has("Ausente"), incluso: has("Incluso"), extracao: has("Extração indicada"),
      coroa: has("Coroa","Coroa / prótese","Prótese coronária/unitária"), implante: has("Implante") || rz?.tipo === "Implante",
      resto: has("Resto radicular"), fratura: has("Fratura"), raizCor, proteseTotal: !!reg?.proteseTotal,
      letras: [...e].map(x => SIGLA[x]).filter(Boolean)
    };
  }
  const SEXTANTES = [["S1","Superior posterior direito (18 a 14)"],["S2","Superior anterior (13 a 23)"],["S3","Superior posterior esquerdo (24 a 28)"],
    ["S4","Inferior posterior esquerdo (38 a 34)"],["S5","Inferior anterior (33 a 43)"],["S6","Inferior posterior direito (44 a 48)"]];
  const PROCEDIMENTOS = [
    // [nome, precisa de dente?, precisa de face?]
    ["Restauração em resina", true, true], ["Restauração em ionômero", true, true],
    ["Restauração em amálgama", true, true], ["Restauração provisória", true, true],
    ["Selante", true, true], ["Tratamento endodôntico unirradicular", true, false], ["Tratamento endodôntico multirradicular", true, false],
    ["Pulpotomia", true, false], ["Exodontia", true, false], ["Exodontia de decíduo", true, false],
    ["Coroa", true, false], ["Drenagem de abscesso", true, false], ["Radiografia periapical", true, false],
    ["Ajuste oclusal", true, false], ["Exodontia de resto radicular", true, false],
    ["Exame clínico", false, false], ["Profilaxia", false, false],
    ["Aplicação de flúor", false, false], ["Raspagem supragengival", false, false],
    ["Raspagem subgengival", false, false], ["Orientação de higiene bucal", false, false],
    ["Escovação supervisionada", false, false]
  ];
  const NOMES_NOVOS = { "Restauração em resina composta": "Restauração em resina", "Restauração em ionômero de vidro": "Restauração em ionômero",
    "Tratamento endodôntico (canal)": "Tratamento endodôntico unirradicular", "Exodontia de dente permanente": "Exodontia",
    "Exodontia de dente decíduo": "Exodontia de decíduo", "Coroa / prótese": "Coroa", "Remoção de resto radicular": "Exodontia de resto radicular",
    "Exame clínico / primeira consulta": "Exame clínico", "Profilaxia / remoção de placa": "Profilaxia", "Aplicação tópica de flúor": "Aplicação de flúor" };
  // escolhe o nome que existe na lista da unidade (nome novo; se a migração não foi rodada, o antigo)
  function procDisponivel(novo){
    const lista = listaProcedimentos().map(p => p[0]);
    if (lista.includes(novo)) return novo;
    const antigo = Object.keys(NOMES_NOVOS).find(k => NOMES_NOVOS[k] === novo);
    return antigo && lista.includes(antigo) ? antigo : novo;
  }
  // canal: molares e 1º pré-molar superior = multirradicular; o resto = unirradicular
  const multirradicular = n => n % 10 >= 6 || n === 14 || n === 24;
  const procEndo = n => procDisponivel(multirradicular(n) ? "Tratamento endodôntico multirradicular" : "Tratamento endodôntico unirradicular");
  // na janela do dente, esconde a endodontia que não combina com o dente (pré-molares mostram as duas)
  function procCabeNoDente(nome, n){
    const pm = n % 10 === 4 || n % 10 === 5;
    if (/unirradicular/.test(nome)) return pm || !multirradicular(n);
    if (/multirradicular/.test(nome)) return pm || multirradicular(n);
    return true;
  }
  // nome para documentos do paciente: o "(canal)" só aparece no impresso
  const nomeImpresso = nome => nome.replace(/^Tratamento endodôntico(?! \(canal\))/, "Tratamento endodôntico (canal)");
  const ARCADAS = {
    permSup: [[18,17,16,15,14,13,12,11],[21,22,23,24,25,26,27,28]],
    permInf: [[48,47,46,45,44,43,42,41],[31,32,33,34,35,36,37,38]],
    decSup:  [[55,54,53,52,51],[61,62,63,64,65]],
    decInf:  [[85,84,83,82,81],[71,72,73,74,75]]
  };

  function nomeDente(n){
    const q = Math.floor(n/10), p = n % 10, dec = q >= 5;
    const nomes = dec ? ["","incisivo central","incisivo lateral","canino","1º molar","2º molar"]
                      : ["","incisivo central","incisivo lateral","canino","1º pré-molar","2º pré-molar","1º molar","2º molar","3º molar"];
    const lado = { 1:"superior direito", 2:"superior esquerdo", 3:"inferior esquerdo", 4:"inferior direito" }[dec ? q-4 : q];
    return `${nomes[p]}${dec ? " decíduo" : ""} ${lado}`;
  }
  const anterior = n => n % 10 <= 3;
  const superior = n => [1,2,5,6].includes(Math.floor(n/10));
  // quadrantes 1,4,5,8 ficam à esquerda da tela → mesial do lado direito do desenho
  const mesialDireita = n => [1,4,5,8].includes(Math.floor(n/10));
  function rotuloFace(n, f){
    if (f === "O") return anterior(n) ? "Incisal" : "Oclusal";
    if (f === "L") return superior(n) ? "Palatina" : "Lingual";
    return { V:"Vestibular", M:"Mesial", D:"Distal" }[f];
  }
  // posição de cada face no desenho (topo, baixo, esq, dir, centro)
  function posFaces(n){
    const topo = superior(n) ? "V" : "L", baixo = superior(n) ? "L" : "V";
    const esq = mesialDireita(n) ? "D" : "M", dir = mesialDireita(n) ? "M" : "D";
    return { topo, baixo, esq, dir, centro: "O" };
  }

  function svgDente(n, reg, opts = {}){
    const faces = reg?.faces || {}, v = visual(reg);
    const p = posFaces(n);
    const ausente = v.ausente;
    const formas = [[p.topo, "0,0 40,0 28,12 12,12"], [p.baixo, "0,40 40,40 28,28 12,28"],
      [p.esq, "0,0 12,12 12,28 0,40"], [p.dir, "40,0 28,12 28,28 40,40"], ["O", "12,12 28,12 28,28 12,28"]];
    let s = `<svg viewBox="-3 -3 46 58" xmlns="http://www.w3.org/2000/svg">`;
    formas.forEach(([f, pts]) => { const c = COR_FACE[faces[f]];
      s += `<polygon class="face" data-f="${f}" points="${pts}" fill="${ausente ? "#eceef1" : c && !contorno(c) ? c : "#fff"}" stroke="#9aa1ad" stroke-width="1"/>`; });
    // estilo acadêmico: vermelho e preto só no contorno (desenhado por cima, sem atrapalhar o clique)
    if (!ausente) formas.forEach(([f, pts]) => { const c = COR_FACE[faces[f]];
      if (contorno(c)) s += `<polygon points="${pts}" fill="none" stroke="${c}" stroke-width="2.8" stroke-linejoin="round" pointer-events="none"/>`; });
    // marcações do dente inteiro
    if (ausente) s += `<path d="M2 2 L38 38 M38 2 L2 38" stroke="${corAusente(v)}" stroke-width="3" stroke-linecap="round"/>`;
    if (v.extracao) s += `<path d="M2 2 L38 38 M38 2 L2 38" stroke="#D9534F" stroke-width="3.5" stroke-linecap="round" pointer-events="none"/>`;
    if (v.coroa) s += `<circle cx="20" cy="20" r="21" fill="none" stroke="#3A70C9" stroke-width="2.6" pointer-events="none"/>`;
    if (v.fratura) s += `<path d="M6 34 L16 22 L22 28 L34 8" fill="none" stroke="#D9534F" stroke-width="2.6" stroke-linejoin="round" pointer-events="none"/>`;
    if (v.raizCor) s += contorno(v.raizCor) ? `<rect x="16.6" y="44.6" width="6.8" height="8.8" rx="2" fill="#fff" stroke="${v.raizCor}" stroke-width="1.8"/>`
      : `<rect x="16" y="44" width="8" height="10" rx="2" fill="${v.raizCor}"/>`;
    return s + "</svg>";
  }

  // ---------- Desenho anatômico (vista vestibular, oclusal e palatina/lingual) ----------
  function tipoDente(n){
    const p = n % 10, dec = Math.floor(n/10) >= 5;
    if (p <= 2) return "incisivo";
    if (p === 3) return "canino";
    if (dec) return "molar";
    return p <= 5 ? "premolar" : "molar";
  }
  // Formas no "espaço do dente": coroa de y=0 (borda oclusal/incisal) até ~21 (colo); raízes até ~62
  const FORMA = {
    incisivo: { coroa: "M12 1 C16 -0.5 24 -0.5 28 1 C29.2 9 27.6 16 25 22 C22 20.6 18 20.6 15 22 C12.4 16 10.8 9 12 1 Z",
                raizes: [["M15 22 C15.5 38 18.4 50 20 56 C21.6 50 24.5 38 25 22 C22 20.6 18 20.6 15 22 Z", 1]] },
    canino:   { coroa: "M20 -1.5 C23.5 0 28.4 4 28.8 8.5 C29.2 13.5 27.2 18.5 25.6 21.8 C22 20.3 18 20.3 14.4 21.8 C12.8 18.5 10.8 13.5 11.2 8.5 C11.6 4 16.5 0 20 -1.5 Z",
                raizes: [["M14.4 21.8 C15 40 18 56 20 62 C22 56 25 40 25.6 21.8 C22 20.3 18 20.3 14.4 21.8 Z", 1]] },
    premolar: { coroa: "M10.5 7 C10.5 2 14 0 16.5 3.5 C18 1.2 22 1.2 23.5 3.5 C26 0 29.5 2 29.5 7 C30 13 28.2 18 26.6 21.2 C22 19.6 18 19.6 13.4 21.2 C11.8 18 10 13 10.5 7 Z",
                raizes: [["M13.4 21.2 C14 36 17 50 20 57 C23 50 26 36 26.6 21.2 C22 19.6 18 19.6 13.4 21.2 Z", 1]] },
    molarSup: { coroa: "M5.5 6.5 C5.5 1.2 10.5 -0.2 13.5 3 C15.5 0 18 -0.5 20 2.6 C22 -0.5 24.5 0 26.5 3 C29.5 -0.2 34.5 1.2 34.5 6.5 C35.2 13 32.4 18.4 30.4 21.4 C24 19.4 16 19.4 9.6 21.4 C7.6 18.4 4.8 13 5.5 6.5 Z",
                raizes: [["M15 20 C15 34 17.5 47 20 54 C22.5 47 25 34 25 20 Z", .72],
                         ["M9.6 21.4 C8.6 32 8.8 43 12.2 51 C15 45.5 16.4 33 17.2 19.8 Z", 1],
                         ["M30.4 21.4 C31.4 32 31.2 43 27.8 51 C25 45.5 23.6 33 22.8 19.8 Z", 1]] },
    molarInf: { coroa: "M5.5 6.5 C5.5 1.2 10.5 -0.2 13.5 3 C15.5 0 18 -0.5 20 2.6 C22 -0.5 24.5 0 26.5 3 C29.5 -0.2 34.5 1.2 34.5 6.5 C35.2 13 32.4 18.4 30.4 21.4 C24 19.4 16 19.4 9.6 21.4 C7.6 18.4 4.8 13 5.5 6.5 Z",
                raizes: [["M9.6 21.4 C8 33 9 46 12.6 56 C16.2 48 17.6 34 18.2 19.8 Z", 1],
                         ["M30.4 21.4 C32 33 31 46 27.4 56 C23.8 48 22.4 34 21.8 19.8 Z", 1]] }
  };
  function tipoForma(n){
    const t = tipoDente(n);
    if (t !== "molar") return t;
    return superior(n) ? "molarSup" : "molarInf";
  }
  // largura relativa de cada dente (lateral e 3º molar menores)
  function escalaX(n){
    const p = n % 10, dec = Math.floor(n/10) >= 5;
    if (dec) return p <= 2 ? .82 : p === 3 ? .85 : .82;
    if (p === 2) return superior(n) ? .86 : .92;
    if (p === 1 && !superior(n)) return .84;
    if (p === 8) return .9;
    return 1;
  }
  // contorno da vista oclusal: [caminho, caixa]
  function oclusal(tipo, cy, n){
    const inf = !superior(n);
    const dims = { incisivo:[inf ? 7 : 9, 5], canino:[8, 7.2], premolar:[9, 8.6], molar:[13, 11] }[tipo];
    const [hx, hy] = dims, x0 = 20-hx, x1 = 20+hx, y0 = cy-hy, y1 = cy+hy;
    let d;
    if (tipo === "molar")
      d = `M${x0+4} ${y0+1} C${x0+8} ${y0-1} ${x1-8} ${y0-1} ${x1-4} ${y0+1} C${x1+.5} ${y0+3} ${x1+.5} ${y1-3} ${x1-4} ${y1-1}
           C${x1-8} ${y1+1} ${x0+8} ${y1+1} ${x0+4} ${y1-1} C${x0-.5} ${y1-3} ${x0-.5} ${y0+3} ${x0+4} ${y0+1} Z`;
    else if (tipo === "canino")
      d = `M20 ${y0} C${x1-2} ${y0+1} ${x1} ${cy-2} ${x1} ${cy} C${x1} ${cy+3} ${x1-3} ${y1} 20 ${y1} C${x0+3} ${y1} ${x0} ${cy+3} ${x0} ${cy} C${x0} ${cy-2} ${x0+2} ${y0+1} 20 ${y0} Z`;
    else d = `M${x0} ${cy} C${x0} ${y0+1} ${x0+hx*.45} ${y0} 20 ${y0} C${x1-hx*.45} ${y0} ${x1} ${y0+1} ${x1} ${cy} C${x1} ${y1-1} ${x1-hx*.45} ${y1} 20 ${y1} C${x0+hx*.45} ${y1} ${x0} ${y1-1} ${x0} ${cy} Z`;
    return { d, b: [x0, y0, x1, y1] };
  }
  // relevo da face oclusal (cúspides com brilho e sulcos)
  function anatomiaOclusal(tipo, b, cy, g){
    const [x0,y0,x1,y1] = b, cusp = (cx, cyy, rx, ry) => `<ellipse cx="${cx}" cy="${cyy}" rx="${rx}" ry="${ry}" fill="url(#${g}c)"/>`;
    const sulco = d => `<path d="${d}" fill="none" stroke="#7d828b" stroke-width=".75" stroke-linecap="round" opacity=".75"/>`;
    if (tipo === "molar")
      return cusp(x0+6.5, y0+5.5, 5, 4.2) + cusp(x1-6.5, y0+5.5, 5, 4.2) + cusp(x0+6.5, y1-5.5, 5, 4.2) + cusp(x1-6.5, y1-5.5, 5, 4.2)
        + sulco(`M${x0+3.5} ${cy+.5} C${x0+9} ${cy-1.5} ${x1-9} ${cy+1.5} ${x1-3.5} ${cy-.5}`)
        + sulco(`M20 ${y0+2.5} C18.8 ${cy-3} 21.2 ${cy+3} 20 ${y1-2.5}`)
        + sulco(`M${x0+6} ${cy-1} l-2 -3 M${x1-6} ${cy} l2 3`)
        + `<circle cx="20" cy="${cy}" r=".9" fill="#6f747d" opacity=".7"/>`;
    if (tipo === "premolar")
      return cusp(20, y0+4.2, 6.2, 3.6) + cusp(20, y1-4.2, 5.6, 3.3)
        + sulco(`M${x0+2.5} ${cy+.4} C${x0+6} ${cy-1.2} ${x1-6} ${cy+1.2} ${x1-2.5} ${cy-.4}`)
        + `<circle cx="${x0+3.2}" cy="${cy}" r=".7" fill="#6f747d" opacity=".6"/><circle cx="${x1-3.2}" cy="${cy}" r=".7" fill="#6f747d" opacity=".6"/>`;
    if (tipo === "canino")
      return cusp(20, cy, 3.2, 3) + sulco(`M${x0+2} ${cy} L17 ${cy} M23 ${cy} L${x1-2} ${cy}`).replace('opacity=".75"', 'opacity=".35"');
    return `<ellipse cx="20" cy="${cy-.4}" rx="${(x1-x0)/2-1.6}" ry="1.5" fill="url(#${g}c)"/>`
      + sulco(`M${x0+2} ${cy+.8} C${x0+6} ${cy+1.8} ${x1-6} ${cy+1.8} ${x1-2} ${cy+.8}`).replace('opacity=".75"', 'opacity=".3"');
  }

  let uidSvg = 0;
  function svgDenteAnat(n, reg){
    const faces = reg?.faces || {}, t = tipoDente(n), f = FORMA[tipoForma(n)], p = posFaces(n), v = visual(reg);
    const g = "t" + (++uidSvg);
    const dec = Math.floor(n/10) >= 5, sx = escalaX(n) * (dec ? .92 : 1), sy = dec ? .82 : 1;
    const ausente = v.ausente, resto = v.resto, impl = v.implante;
    const coroaCor = face => v.proteseTotal ? null : COR_FACE[faces[face]];
    const corRaiz = v.raizCor;
    const coroaProt = v.coroa;

    const defs = `<defs>
      <linearGradient id="${g}e" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#b9bdc4"/><stop offset=".22" stop-color="#eceef0"/><stop offset=".42" stop-color="#ffffff"/>
        <stop offset=".7" stop-color="#f1f2f3"/><stop offset="1" stop-color="#a9aeb6"/></linearGradient>
      <linearGradient id="${g}r" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#c79868"/><stop offset=".3" stop-color="#ecc797"/><stop offset=".5" stop-color="#f6d9b2"/>
        <stop offset=".78" stop-color="#e2b682"/><stop offset="1" stop-color="#b9875a"/></linearGradient>
      <linearGradient id="${g}v" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#e9cfa6" stop-opacity="0"/>
        <stop offset="1" stop-color="#d8b48a" stop-opacity=".55"/></linearGradient>
      <radialGradient id="${g}o" cx=".42" cy=".38" r=".7">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eef0f2"/><stop offset=".85" stop-color="#cfd3d9"/><stop offset="1" stop-color="#a7acb4"/></radialGradient>
      <radialGradient id="${g}c" cx=".4" cy=".35" r=".65">
        <stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".6" stop-color="#f4f5f6" stop-opacity=".5"/><stop offset="1" stop-color="#d9dce0" stop-opacity="0"/></radialGradient>
      <filter id="${g}s" x="-20%" y="-10%" width="140%" height="130%"><feDropShadow dx="0" dy=".7" stdDeviation=".7" flood-color="#3a4150" flood-opacity=".28"/></filter>
    </defs>`;

    const lado = (transf, face) => {
      let s = `<g transform="${transf}">`;
      if (impl){
        s += `<path d="M16 21 L24 21 L23 50 Q20 54 17 50 Z" fill="url(#${g}e)" stroke="#5f7fb3" stroke-width=".9"/>
          ${[25,29,33,37,41,45].map(y => `<path d="M15.6 ${y} L24.4 ${y-1.6}" stroke="#4a6aa0" stroke-width="1.1"/>`).join("")}`;
      } else {
        f.raizes.forEach(([d, op]) => {
          s += contorno(corRaiz)
            ? `<path d="${d}" fill="url(#${g}r)" fill-opacity="${op}" stroke="${corRaiz}" stroke-width="1.7" ${op < 1 ? 'opacity=".75"' : ""}/>`
            : `<path d="${d}" fill="${corRaiz || `url(#${g}r)`}" fill-opacity="${corRaiz ? .9 : op}" stroke="${corRaiz ? corRaiz : "#b88a5c"}" stroke-width=".6" ${op < 1 ? 'opacity=".75"' : ""}/>`;
        });
      }
      if (!resto){
        const cor = coroaCor(face);
        s += `<path d="${f.coroa}" fill="url(#${g}e)" stroke="${coroaProt ? "#3A70C9" : "#a3a8b0"}" stroke-width="${coroaProt ? 2.4 : .6}"/>`;
        s += `<path d="${f.coroa}" fill="url(#${g}v)"/>`;
        if (cor) s += contorno(cor) ? `<path d="${f.coroa}" fill="${cor}" fill-opacity=".08" stroke="${cor}" stroke-width="2.3" stroke-linejoin="round"/>`
          : `<path d="${f.coroa}" fill="${cor}" fill-opacity=".82"/>`;
        if (v.proteseTotal) s += `<path d="${f.coroa}" fill="#f2c9a6" fill-opacity=".85"/>`;
        // brilho do esmalte
        s += `<path d="M17 4 C16 8 16 13 17.2 17" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity="${cor ? .45 : .9}"/>`;
      }
      return s + "</g>";
    };

    const o = oclusal(t, 64, n), [x0,y0,x1,y1] = o.b;
    const ix0 = x0 + (x1-x0)*.32, ix1 = x1 - (x1-x0)*.32, iy0 = y0 + (y1-y0)*.32, iy1 = y1 - (y1-y0)*.32;
    const reg5 = {
      topo:  `${x0-2},${y0-2} ${x1+2},${y0-2} ${ix1},${iy0} ${ix0},${iy0}`,
      baixo: `${x0-2},${y1+2} ${x1+2},${y1+2} ${ix1},${iy1} ${ix0},${iy1}`,
      esq:   `${x0-2},${y0-2} ${ix0},${iy0} ${ix0},${iy1} ${x0-2},${y1+2}`,
      dir:   `${x1+2},${y0-2} ${ix1},${iy0} ${ix1},${iy1} ${x1+2},${y1+2}`,
      centro:`${ix0},${iy0} ${ix1},${iy0} ${ix1},${iy1} ${ix0},${iy1}` };
    let ocl;
    if (resto) ocl = `<ellipse cx="20" cy="64" rx="5" ry="4" fill="url(#${g}r)" stroke="#D9534F" stroke-width="1.4"/>`;
    else {
      ocl = `<clipPath id="${g}k"><path d="${o.d}"/></clipPath>
        <path d="${o.d}" fill="url(#${g}o)" stroke="${coroaProt ? "#3A70C9" : "#9da2ab"}" stroke-width="${coroaProt ? 2.2 : .6}"/>
        <g clip-path="url(#${g}k)">${anatomiaOclusal(t, o.b, 64, g)}
          ${Object.entries(reg5).map(([pos, pts]) => { const c = coroaCor(p[pos]);
            return !c ? "" : contorno(c) ? `<polygon points="${pts}" fill="${c}" fill-opacity=".08" stroke="${c}" stroke-width="1.9" stroke-linejoin="round"/>`
              : `<polygon points="${pts}" fill="${c}" fill-opacity=".8"/>`; }).join("")}</g>`;
    }

    let s = `<svg viewBox="0 0 40 128" xmlns="http://www.w3.org/2000/svg">${defs}
      <g opacity="${ausente ? .16 : v.incluso ? .45 : 1}" filter="url(#${g}s)" transform="translate(20 64) scale(${sx} ${sy}) translate(-20 -64)">
      ${lado("translate(0 50) scale(1 -0.8)", p.topo)}
      ${ocl}
      ${lado("translate(0 78) scale(1 0.8)", p.baixo)}</g>`;
    if (v.extracao) s += `<path d="M7 34 L33 94 M33 34 L7 94" stroke="#D9534F" stroke-width="3" stroke-linecap="round"/>`;
    if (ausente) s += `<path d="M9 40 L31 88 M31 40 L9 88" stroke="${corAusente(v)}" stroke-width="2.4" stroke-linecap="round"/>`;
    if (v.proteseTotal) s += `<text x="20" y="67" text-anchor="middle" font-size="8" font-weight="800" fill="#a0603a">PT</text>`;
    s += siglasSVG(v.letras, superior(n) ? 47 : 81);
    if (v.fratura) s += `<path d="M12 38 L18 44 L22 40 L28 46" fill="none" stroke="#D9534F" stroke-width="2" stroke-linejoin="round"/>
      <path d="M12 84 L18 90 L22 86 L28 92" fill="none" stroke="#D9534F" stroke-width="2" stroke-linejoin="round"/>`;
    return s + "</svg>";
  }

  // siglas (C, R, Rc, H…) desenhadas sobre a coroa
  function siglasSVG(letras, y){
    if (!letras.length) return "";
    const mostrar = letras.slice(0, 2), txt = mostrar.map(l => l[0]).join(" ") + (letras.length > 2 ? "+" : "");
    const w = Math.max(12, txt.length * 4.6 + 4);
    return `<g><rect x="${20 - w/2}" y="${y - 6.5}" width="${w}" height="9" rx="4.5" fill="#fff" stroke="${mostrar[0][1]}" stroke-width=".9" opacity=".95"/>
      <text x="20" y="${y}" text-anchor="middle" font-size="6.6" font-weight="800" font-family="Arial" fill="${mostrar[0][1]}">${esc(txt)}</text></g>`;
  }

  function anosDe(dn){ if (!dn) return 30; const n = new Date(dn+"T00:00"), h = new Date();
    let a = h.getFullYear()-n.getFullYear(); if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) a--; return a; }

  // Monta o odontograma dentro de "el". opts: { editavel, atendimentoId, dataNasc }
  async function montarOdontograma(el, cidadaoId, opts = {}){
    el.innerHTML = '<div class="nada">Carregando odontograma...</div>';
    await Promise.all([spritePronto, financasPronto]);
    const [od, pr, ger, hi] = await Promise.all([
      sb.from("odontograma").select("*").eq("cidadao_id", cidadaoId),
      sb.from("procedimentos_odonto").select("*")
        .eq("cidadao_id", cidadaoId).neq("status", "Cancelado").order("criado_em"),
      sb.from("odonto_cidadao").select("*").eq("cidadao_id", cidadaoId).maybeSingle(),
      sb.from("odontograma_historico").select("id, criado_em, dentes, geral").eq("cidadao_id", cidadaoId).order("criado_em", { ascending:false }).limit(30),
      financas?.convPaciente ? sb.from("cidadaos").select("pagamento, convenio_id, convenio_validade").eq("id", cidadaoId).maybeSingle() : { data: null },
      opts.editavel ? carregarSaude(cidadaoId) : null
    ]).then(r => { cidOdo = r[4]?.data || null; saudeOdo = r[5]; return r.slice(0, 4); });
    const erro = [od, pr, ger, hi].find(r => r.error);
    if (erro){ el.innerHTML = `<div class="nada">Erro: ${esc(erro.error.message)}</div>`; return; }
    const anos = anosDe(opts.dataNasc), ant = el._odo;
    el._odo = {
      cidadaoId, opts, mapa: Object.fromEntries(od.data.map(r => [r.dente, r])), procs: pr.data,
      geral: ger.data || { protese_total_sup:false, protese_total_inf:false, aparelho:false, contencao:false },
      hist: hi.data, periodo: ant?.periodo && hi.data.some(h => h.id === ant.periodo) ? ant.periodo : "atual",
      denticao: ant?.denticao || (anos < 6 ? "dec" : anos < 13 ? "mista" : "perm")
    };
    el._odo.cidadao = cidOdo; el._odo.saude = saudeOdo;
    if (finOk()){
      if (ant?.cidadaoId === cidadaoId && pagadorValido(ant?.pagador)){ el._odo.pagador = ant.pagador; el._odo.origemPagador = ant.origemPagador; }
      else [el._odo.pagador, el._odo.origemPagador] = pagadorPadrao(el._odo);
    }
    desenharOdontograma(el);
  }

  // O que está marcado em vermelho no odontograma e ainda não tem procedimento planejado
  function sugestoesDoOdontograma(st, pend){
    const out = [], temPlano = (n, re) => pend.some(p => p.dente === n && re.test(p.procedimento));
    Object.values(st.mapa).forEach(r => {
      const n = r.dente, e = new Set(r.estados || []), dec = Math.floor(n/10) >= 5;
      if (regComGeral(st, n, st.mapa, st.geral)?.proteseTotal || e.has("Ausente") || e.has("Extraído")) return;
      const add = (motivo, proc, re, faces = []) => { if (!temPlano(n, re)) out.push({ dente: n, motivo, proc, faces }); };
      if (e.has("Extração indicada") || e.has("Resto radicular"))
        add(e.has("Resto radicular") ? "resto radicular" : "extração indicada", procDisponivel(e.has("Resto radicular") ? "Exodontia de resto radicular" : dec ? "Exodontia de decíduo" : "Exodontia"), /Exodontia|resto radicular/);
      else {
        const vermelhas = Object.keys(r.faces || {}).filter(f => FACE_VERMELHA(r.faces[f])), pretas = Object.keys(r.faces || {}).filter(f => FACE_PRETA(r.faces[f]));
        if (vermelhas.length || pretas.length) add(vermelhas.length && pretas.length ? "faces a tratar e restauração insatisfatória" : vermelhas.length ? "faces a tratar" : "restauração insatisfatória (refazer)",
          procDisponivel("Restauração em resina"), /^Restauração/, [...vermelhas, ...pretas]);
        else if (e.has("Cariado") || e.has("Restaurado com cárie")) add(e.has("Cariado") ? "cariado" : "restaurado com cárie", procDisponivel("Restauração em resina"), /^Restauração/);
        if (e.has("Necessita de tratamento endodôntico") || e.has("Canal indicado") || (r.raiz?.tipo === "Endodontia" && !r.raiz.tratado && !r.raiz.insatisfatorio))
          add("necessita de tratamento endodôntico", dec ? "Pulpotomia" : procEndo(n), /endodôntico|Pulpotomia/);
        if (r.raiz?.tipo === "Endodontia" && r.raiz.insatisfatorio) add("endodontia insatisfatória (retratamento)", procEndo(n), /endodôntico/);
        if (e.has("Selante indicado")) add("selante indicado", "Selante", /^Selante/);
        if (e.has("Cárie da raiz") || (r.raiz?.tipo === "Cárie de raiz" && !r.raiz.tratado)) add("cárie de raiz", procDisponivel("Restauração em ionômero"), /ionômero/);
        if (e.has("Fratura")) add("fratura", procDisponivel("Restauração em resina"), /^Restauração/);
      }
    });
    return out.sort((a, b) => a.dente - b.dente);
  }

  // registro do dente já com a "prótese total" da arcada aplicada
  function regComGeral(st, n, mapa, geral){
    const r = mapa[n];
    const pt = (superior(n) && geral.protese_total_sup) || (!superior(n) && geral.protese_total_inf);
    return pt ? { ...(r || { estados: [], faces: {} }), proteseTotal: true } : r;
  }

  // siglas das faces na ordem de costume: M, O/I, D, V, L/P  → ex.: "MOD"
  function siglasFaces(n, faces){
    const ordem = ["M", "O", "D", "V", "L"], sig = f => f === "O" ? (anterior(n) ? "I" : "O") : f === "L" ? (superior(n) ? "P" : "L") : f;
    return ordem.filter(f => faces.includes(f)).map(sig).join("");
  }
  const textoFaces = (n, faces) => faces?.length ? `${faces.length} face${faces.length > 1 ? "s" : ""} (${siglasFaces(n, faces)})` : "";
  function textoLocal(p){
    if (p.dente) return "Dente " + p.dente + (p.faces?.length ? " · " + textoFaces(p.dente, p.faces) : "");
    if (p.local === "Sextante") return "Sextante " + (p.local_detalhe || "");
    if (p.local === "Arcada") return "Arcada " + (p.local_detalhe || "").toLowerCase();
    if (p.local === "Outro") return p.local_detalhe || "Outro local";
    return "Boca toda";
  }

  function desenharOdontograma(el){
    const st = el._odo, atual = st.periodo === "atual", ed = st.opts.editavel && atual;
    const snap = atual ? null : st.hist.find(h => h.id === st.periodo);
    const mapa = atual ? st.mapa : Object.fromEntries((snap.dentes || []).map(d => [d.dente, d]));
    const geral = atual ? st.geral : { ...{ protese_total_sup:false, protese_total_inf:false, aparelho:false, contencao:false }, ...(snap.geral || {}) };
    const dente = n => { const reg = regComGeral(st, n, mapa, geral);
      const marcado = reg && (reg.estados?.length || Object.keys(reg.faces || {}).length || reg.raiz?.tipo || reg.proteseTotal);
      const num = `<span class="num">${n}</span>`;
      const dica = [n + " · " + nomeDente(n), reg?.proteseTotal ? "prótese total" : "", ...(reg?.estados || []),
        reg?.raiz?.tipo ? "raiz: " + reg.raiz.tipo.toLowerCase() + (reg.raiz.insatisfatorio ? " (insatisfatória)" : reg.raiz.tratado ? " (tratada)" : " (a tratar)") : "", reg?.observacao || ""].filter(Boolean).join(" · ");
      return `<div class="dente ${ed ? "editavel" : ""} ${marcado ? "marcado" : ""}" data-d="${n}" title="${esc(dica)}">
        ${superior(n) ? "" : num}${htmlDente(n, reg)}${superior(n) ? num : ""}</div>`; };
    const linha = l => { const sup = superior(l[0][0]);
      const vg = sprite?.base?.get(l[0][0])?.vagas, fr = vg ? [vg[1][0], vg[2][0] - vg[1][0], CV_H - vg[2][0]].map(x => x.toFixed(1) + "fr").join(" ") : null;
      const estilo = fr ? `style="grid-template-rows:${sup ? fr + " 24px" : "24px " + fr}"` : "";
      const rot = `<div class="odo-rot ${sup ? "sup" : "inf"}" ${estilo}>${sup ? "" : "<i></i>"}
        <span>${sup ? "Vestibular" : "Lingual"}</span><span>Oclusal</span><span>${sup ? "Palatina" : "Vestibular"}</span>${sup ? "<i></i>" : ""}</div>`;
      return `<div class="odo-linha">${rot}<div class="odo-metade">${l[0].map(dente).join("")}</div><div class="odo-metade">${l[1].map(dente).join("")}</div><div class="odo-rot-esp"></div></div>`; };
    const A = ARCADAS, d = st.denticao;
    const arc = d === "perm" ? linha(A.permSup) + '<div class="odo-sep"></div>' + linha(A.permInf)
              : d === "dec"  ? linha(A.decSup) + '<div class="odo-sep"></div>' + linha(A.decInf)
              : linha(A.permSup) + linha(A.decSup) + '<div class="odo-sep"></div>' + linha(A.decInf) + linha(A.permInf);

    const pend = st.procs.filter(p => p.status === "Planejado");
    const sugestoes = atual ? sugestoesDoOdontograma(st, pend) : [];
    // no atendimento (SOAP) não aparece nada de valores: preço, pagador e total ficam em "Planos e orçamentos"
    const verValores = finOk() && !st.opts.atendimentoId;
    const hoje = st.opts.atendimentoId ? st.procs.filter(p => p.status === "Realizado" && p.atendimento_id === st.opts.atendimentoId) : [];
    const linhaProc = p => `<div class="linha"><div class="grow"><b>${esc(p.procedimento)}</b>
        <small>${esc(textoLocal(p))}${(p.quantidade || 1) > 1 ? " · " + p.quantidade + "×" : ""}${p.realizado_em ? " · " + new Date(p.realizado_em).toLocaleDateString("pt-BR") : ""}${p.descricao ? " · " + esc(p.descricao) : ""}</small></div>
        ${verValores ? (p.pagador && chavePagador(p) !== st.pagador ? `<span class="pag-chip" title="Este item não segue o pagador do plano">${esc(p.pagador)}</span>` : "") + htmlPreco(p) : ""}
        ${p.status === "Planejado" ? "" : `<span class="tag-proc ${p.status}">${p.status}</span>`}
        ${ed && p.status === "Planejado" && st.opts.atendimentoId ? `<button class="mini" data-feito="${p.id}">Fazer hoje</button>` : ""}
        ${ed ? `<button class="x" data-cancela="${p.id}" title="Cancelar">×</button>` : ""}</div>`;
    const opPeriodo = `<option value="atual" ${atual ? "selected" : ""}>Atual</option>` +
      st.hist.map(h => `<option value="${h.id}" ${st.periodo === h.id ? "selected" : ""}>${new Date(h.criado_em).toLocaleDateString("pt-BR")}</option>`).join("");
    const chk = (k, t) => `<label class="chk" style="margin:0"><input type="checkbox" data-geral="${k}" ${geral[k] ? "checked" : ""} ${ed ? "" : "disabled"}> ${t}</label>`;

    el.innerHTML = `
      <div class="odo-topo">
        <div class="seg">${[["perm","Permanente"],["mista","Mista"],["dec","Decídua"]].map(([k,t]) => `<button data-den="${k}" class="${d === k ? "on" : ""}">${t}</button>`).join("")}</div>
        <span class="grow"></span>
        ${ed ? `<button class="sec mini" data-geral-proc="1">+ Procedimento (sextante, arcada, outro)</button>` : ""}
      </div>
      ${ed && st.geral.desfazer ? `<div class="odo-desfazer">Última ação: <b>${esc(st.geral.desfazer.acao)}</b>
        (${new Date(st.geral.desfazer.em).toLocaleString("pt-BR", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" })})
        <button class="sec mini" id="odo_desfazer">↶ Desfazer</button></div>` : ""}
      ${ed ? `<div class="odo-topo odo-chk-grade" style="gap:16px">${chk("protese_total_sup","Prótese total superior")}${chk("protese_total_inf","Prótese total inferior")}
        ${chk("aparelho","Possui aparelho")}${chk("contencao","Possui contenção")}</div>`
        : [["protese_total_sup","Prótese total superior"],["protese_total_inf","Prótese total inferior"],["aparelho","Usa aparelho"],["contencao","Usa contenção"]]
          .filter(([k]) => geral[k]).map(([, t]) => `<span class="pag-chip" style="margin-right:6px">${t}</span>`).join("")}
      <div class="odo-arcadas">${arc}</div>
      ${htmlLegendaOdo()}
      ${st.opts.resumo ? `<div class="plano-pag" style="margin-top:10px">${pend.length ? `Plano de tratamento: <b>${pend.length} procedimento(s) a fazer</b>` : "Nenhum procedimento no plano."}
        · detalhes e valores em <b>Plano e orçamento</b></div>` : `
      ${hoje.length ? `<div class="odo-tit">Feito neste atendimento <span class="cont">${hoje.length}</span></div><div class="proc-lista">${hoje.map(linhaProc).join("")}</div>` : ""}
      <div class="odo-tit">Plano de tratamento <span class="cont">${pend.length}</span></div>
      ${verValores ? htmlLinhaPagador(st, ed) : ""}
      <div class="proc-lista plano-compacto">${pend.length ? [1,2,3,4,5].map(e => pend.filter(p => etapaDe(p) === e).map(linhaProc).join("")).join("")
        : `<div class="nada">${sugestoes.length ? "Nenhum procedimento colocado no plano ainda." : "Nada pendente."}</div>`}</div>
      ${verValores ? htmlTotaisPlano(pend) : ""}
      ${finOk() && atual && pend.length && !st.opts.atendimentoId && st.opts.editavel ? `<div style="display:flex;justify-content:flex-end;gap:8px;align-items:center;margin-top:8px">
        ${financas.orcOk ? `<button id="odo_orc">Gerar orçamento</button>` : `<span class="nada" style="color:#9a5b00">Para gerar orçamento, rode o modulo15_orcamentos.sql no Supabase.</span>`}</div>` : ""}
      ${sugestoes.length ? `<div class="odo-tit">Sugestões do odontograma <span class="cont">${sugestoes.length}</span></div>
        <div class="proc-lista">${sugestoes.map((g, i) => `<div class="linha"><div class="grow"><b>Dente ${g.dente} · ${esc(g.motivo)}</b>
          <small>Sugestão: ${esc(g.proc)}${g.faces.length ? " · " + textoFaces(g.dente, g.faces) : ""}</small></div>
          ${ed ? `<button class="sec mini" data-sug="${i}">Colocar no plano</button>` : ""}</div>`).join("")}
          ${ed && sugestoes.length > 1 ? `<div style="text-align:right;margin-top:6px"><button class="mini" id="sug_todas">Colocar todas no plano</button></div>` : ""}</div>` : ""}`}`;

    pintarPendentes();
    el.querySelectorAll("[data-den]").forEach(b => b.onclick = () => { st.denticao = b.dataset.den; desenharOdontograma(el); });
    if (el.querySelector("#odo_orc")) el.querySelector("#odo_orc").onclick = () => abrirOrcamento(el);
    el.querySelectorAll("[data-etp]").forEach(sel => sel.onchange = async () => {
      sel.disabled = true;
      const { error } = await sb.from("procedimentos_odonto").update({ etapa: +sel.value }).eq("id", sel.dataset.etp);
      if (error){ sel.disabled = false; return alert("Erro: " + error.message); }
      montarOdontograma(el, st.cidadaoId, st.opts);
    });
    if (!ed) return;
    el.querySelectorAll(".dente").forEach(t => t.onclick = () => abrirDente(el, +t.dataset.d));
    el.querySelector("[data-geral-proc]").onclick = () => abrirProcGeral(el);
    el.querySelectorAll("[data-feito]").forEach(b => b.onclick = () => realizarPlanejado(el, b.dataset.feito));
    const planejar = async lista => {
      const { error } = await sb.from("procedimentos_odonto").insert(lista.map(g => ({ cidadao_id: st.cidadaoId, unidade_id: unidade.id,
        dente: g.dente, faces: g.faces, procedimento: g.proc, status: "Planejado", local: "Dente", ...camposPagador(g.proc, st.pagador), ...(etapaOk ? { etapa: etapaSugerida(g.proc) } : {}) })));
      if (error){ alert("Erro: " + error.message); return; }
      montarOdontograma(el, st.cidadaoId, st.opts);
    };
    el.querySelectorAll("[data-sug]").forEach(b => b.onclick = () => planejar([sugestoes[+b.dataset.sug]]));
    if (el.querySelector("#sug_todas")) el.querySelector("#sug_todas").onclick = () => planejar(sugestoes);
    el.querySelectorAll("[data-cancela]").forEach(b => b.onclick = () => desfazerProcedimento(el, st.procs.find(x => x.id === b.dataset.cancela)));
    // "trocar" o pagador do plano → recalcula os itens que seguiam o pagador antigo
    if (el.querySelector("#plano_todos")) el.querySelector("#plano_todos").onchange = async e => {
      const k = e.target.value, antigo = st.pagador; if (!k) return;
      const lista = pend.filter(p => !p.pagador || chavePagador(p) === antigo);
      if (lista.length && !await confirmar(`Passar o plano para "${nomePagador(k)}"?\nOs valores de ${lista.length} procedimento(s) serão recalculados.`)){ e.target.value = ""; return; }
      e.target.disabled = true;
      const rs = await Promise.all(lista.map(p => sb.from("procedimentos_odonto").update(camposPagador(p.procedimento, k, p.quantidade || 1)).eq("id", p.id)));
      const er = rs.find(r => r.error); if (er) alert("Erro: " + er.error.message);
      st.pagador = k; st.origemPagador = "escolhido agora"; montarOdontograma(el, st.cidadaoId, st.opts);
    };
    if (el.querySelector("#odo_desfazer")) el.querySelector("#odo_desfazer").onclick = () => desfazerUltima(el);
    el.querySelectorAll("[data-geral]").forEach(c => c.onchange = async () => {
      const k = c.dataset.geral, antes = { ...st.geral }, novo = { ...st.geral, [k]: c.checked };
      const arc = k.endsWith("sup") ? "superior" : "inferior";
      let backupDentes = null, acao = null;
      if (k.startsWith("protese_total")){
        const dentes = arc === "superior" ? [...ARCADAS.permSup[0], ...ARCADAS.permSup[1]] : [...ARCADAS.permInf[0], ...ARCADAS.permInf[1]];
        if (c.checked){
          if (!await confirmar(`Marcar PRÓTESE TOTAL ${arc.toUpperCase()}?\n\nTodos os dentes de ${arc === "superior" ? "cima" : "baixo"} ficam como prótese total e não poderão ser marcados um a um.\nOs registros dos dentes NÃO são apagados, e dá para desfazer depois.`)){ c.checked = false; return; }
          acao = `Marcou prótese total ${arc}`;
        } else {
          const escolha = await escolherAoTirarProtese(arc);
          if (!escolha){ c.checked = true; return; }
          acao = `Retirou prótese total ${arc}`;
          if (escolha === "ausentes"){
            backupDentes = dentes.map(n => fotoDente(st, n));
            const { error } = await sb.from("odontograma").upsert(dentes.map(n => ({ cidadao_id: st.cidadaoId, unidade_id: unidade.id, dente: n,
              estados: ["Ausente"], faces: {}, raiz: null })), { onConflict: "cidadao_id,dente" });
            if (error){ alert("Erro: " + error.message); c.checked = true; return; }
            acao += " e marcou os dentes como ausentes";
          }
        }
      }
      const desfazer = acao ? { acao, em: new Date().toISOString(), geral: { protese_total_sup: antes.protese_total_sup, protese_total_inf: antes.protese_total_inf,
        aparelho: antes.aparelho, contencao: antes.contencao }, dentes: backupDentes } : (st.geral.desfazer || null);
      const { error } = await sb.from("odonto_cidadao").upsert({ cidadao_id: st.cidadaoId, unidade_id: unidade.id,
        protese_total_sup: novo.protese_total_sup, protese_total_inf: novo.protese_total_inf, aparelho: novo.aparelho, contencao: novo.contencao, desfazer });
      if (error){ alert("Erro: " + error.message); c.checked = !c.checked; return; }
      montarOdontograma(el, st.cidadaoId, st.opts);
    });
  }

  // Efeito automático de um procedimento no desenho do dente
  function aplicarEfeito(reg, proc, status, faces){
    const est = new Set(reg.estados);
    if (status === "Realizado"){
      if (/^Restauração/.test(proc)){ faces.forEach(f => reg.faces[f] = "Tratado");
        if (!Object.values(reg.faces).some(FACE_A_TRATAR)){ est.delete("Cariado"); est.delete("Restaurado com cárie"); est.delete("Hígido"); est.add("Restaurado"); } }
      if (proc === "Selante"){ faces.forEach(f => reg.faces[f] = "Tratado"); est.delete("Selante indicado"); est.delete("Hígido"); est.add("Hígido selado"); }
      if (/^Exodontia|Remoção de resto/.test(proc)){ est.clear(); est.add("Extraído"); reg.faces = {}; reg.raiz = null; }
      if (/endodôntico/.test(proc)){ est.delete("Necessita de tratamento endodôntico"); est.delete("Canal indicado");
        est.add("Tratamento endodôntico realizado"); reg.raiz = { tipo: "Endodontia", tratado: true }; }
      if (/^Coroa/.test(proc)){ est.add("Coroa"); est.delete("Hígido"); }
    } else {
      if (/^Exodontia|Remoção de resto/.test(proc)) est.add("Extração indicada");
      if (/endodôntico/.test(proc)){ est.add("Necessita de tratamento endodôntico"); reg.raiz = { tipo: "Endodontia", tratado: false }; }
      if (/^Restauração/.test(proc) && faces.length){ faces.forEach(f => { if (!reg.faces[f]) reg.faces[f] = "Não tratado"; }); est.delete("Hígido"); est.add("Cariado"); }
      if (proc === "Selante"){ est.add("Selante indicado"); }
    }
    reg.estados = [...est];
  }

  async function salvarDente(st, n, reg){
    const vazio = !reg.estados.length && !Object.keys(reg.faces).length && !reg.observacao && !reg.raiz?.tipo;
    if (vazio && st.mapa[n]?.id){ await sb.from("odontograma").delete().eq("id", st.mapa[n].id); return null; }
    if (vazio) return null;
    const { error } = await sb.from("odontograma").upsert({
      cidadao_id: st.cidadaoId, unidade_id: unidade.id, dente: n,
      estados: reg.estados, faces: reg.faces, raiz: reg.raiz?.tipo ? reg.raiz : null, observacao: reg.observacao || null
    }, { onConflict: "cidadao_id,dente" });
    return error;
  }

  function abrirDente(el, n){
    const st = el._odo, dec = Math.floor(n/10) >= 5;
    if (regComGeral(st, n, st.mapa, st.geral)?.proteseTotal){
      alert(`O paciente usa prótese total ${superior(n) ? "superior" : "inferior"}. Para marcar este dente, desmarque a prótese total.`); return; }
    const base = st.mapa[n] || { estados: [], faces: {}, observacao: "", raiz: null };
    const reg = { estados: [...base.estados], faces: { ...base.faces }, observacao: base.observacao || "", raiz: base.raiz ? { ...base.raiz } : null };
    const procsDente = st.procs.filter(p => p.dente === n && p.status === "Planejado");
    const pode = s => !(dec && SIT_SO_PERMANENTE.includes(s)) && !(/furca/.test(s) && !DENTES_FURCA.includes(n));
    const chips = lista => lista.filter(pode).map(e => `<button type="button" data-est="${e}" title="${esc(e)}">${esc(ROTULO_SIT[e] || e)}</button>`).join("");
    const ac = estiloOdo === "Acadêmico", bol = (c, cheio) => `<i style="background:${cheio ? c : "#fff"};border:2px solid ${c}"></i>`;

    const etapaOpts = sel => ETAPAS.map((e, k) => `<option value="${k + 1}" ${k + 1 === sel ? "selected" : ""}>${e}</option>`).join("");
    abrirModal(`<h3>Dente ${n}</h3><div class="sub">${nomeDente(n)}</div>
      <div class="dg-card dg-faces-card">
        <div class="dg-topo">
          <div id="dg_anat" class="dg-anat"></div>
          <div class="dente-grande" id="dg"></div>
        </div>
        <div class="dg-leg">
          <span>${bol("#D9534F", !ac)}A tratar</span><span>${bol("#3A70C9", true)}Tratado</span><span>${bol(COR_PRETA, !ac)}Insatisfatório</span></div>
        <div id="dg_faces" class="dg-faces"></div>
      </div>

      <div class="dg-card"><div class="dg-ctit">Raiz e observação</div>
        <div class="dg-campos3">
          <div><label>Raiz</label><select id="dg_raiz"><option value="">Nenhum</option>${RAIZ_TIPOS.map(r => `<option ${reg.raiz?.tipo === r ? "selected" : ""}>${r}</option>`).join("")}</select></div>
          <div><label>Situação da raiz</label><select id="dg_raiz_st">${[["atratar","A tratar"],["tratada","Tratada"],["insat","Insatisfatória"]]
            .map(([k, t]) => `<option value="${k}" ${estadoRaiz(reg.raiz) === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div><label>Observação</label><input id="dg_obs" value="${esc(reg.observacao)}" placeholder="Opcional"></div>
        </div></div>

      <div class="dg-card"><div class="dg-ctit">Condições <span id="dg_marcadas" class="dg-marc"></span></div>
        ${GRUPOS_SIT.map(([g, l]) => { const c = chips(l); return c ? `<div class="dg-bloco"><div class="dg-btit">${g}</div><div class="dg-chips">${c}</div></div>` : ""; }).join("")}
      </div>

      <div class="dg-card"><div class="dg-ctit">Procedimento <span class="dg-marc">opcional</span></div>
        ${procsDente.length ? `<div class="dg-noplano">${procsDente.map(p => `<span class="pag-chip"><i class="dot" style="background:${COR_ETAPA[(p.etapa || etapaSugerida(p.procedimento)) - 1]}"></i>${esc(p.procedimento)}${p.faces?.length ? " · " + siglasFaces(n, p.faces) : ""}</span>`).join("")}</div>` : ""}
        <div class="dg-proc-linha">
          <div><label>Procedimento</label><select id="dg_proc"><option value="">Escolha o procedimento</option>${listaProcedimentos().filter(p => p[1] && procCabeNoDente(p[0], n)).map(p => `<option>${esc(p[0])}</option>`).join("")}</select></div>
          <div><label>Etapa</label><select id="dg_etapa">${etapaOpts(3)}</select></div>
        </div>
        <div id="dg_alerta"></div>
        ${finOk() && !st.opts.atendimentoId ? `<div id="dg_preco_box" style="display:none;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><div id="dg_preco" class="nada"></div>
          <button type="button" class="link-sutil" id="dg_outro">outro pagador para este item</button>
          <select id="dg_pag" class="sel-pag oculto">${opcoesPagador().map(([k, t]) => `<option value="${k}" ${k === st.pagador ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>` : ""}
        <div id="dg_desc_box" class="oculto" style="margin-top:8px"><label>Descrição da evolução</label><input id="dg_desc" placeholder="Opcional"></div>
        <div class="dg-proc-bts">
          <button type="button" class="sec" id="dg_planejar">Colocar no plano</button>
          ${st.opts.atendimentoId ? `<button type="button" class="verde" id="dg_fazer">Realizado hoje</button>` : ""}</div>
      </div>

      <div id="dg_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button id="dg_salvar">Salvar dente</button></div>`, true);
    $("modal").style.maxWidth = "780px";
    $("dg_proc").addEventListener("change", () => {
      const nome = $("dg_proc").value;
      $("dg_alerta").innerHTML = htmlAlertasProc([nome], st.saude);
      if (nome) $("dg_etapa").value = etapaSugerida(nome);
      $("dg_desc_box").classList.toggle("oculto", !nome);
      if ($("dg_preco_box")) $("dg_preco_box").style.display = nome ? "flex" : "none";
    });

    const redesenha = () => {
      $("dg").innerHTML = svgDente(n, reg);
      $("dg_anat").innerHTML = htmlDente(n, reg); pintarPendentes();
      const grupo = fn => Object.keys(reg.faces).filter(f => fn(reg.faces[f])).map(f => rotuloFace(n, f)).join(", ");
      const vermelhas = grupo(FACE_VERMELHA), azuis = grupo(v => !FACE_A_TRATAR(v)), pretas = grupo(FACE_PRETA);
      $("dg_faces").innerHTML = [vermelhas ? `<b style="color:#D9534F">A tratar:</b> ${vermelhas}` : "", azuis ? `<b style="color:#3A70C9">Tratado:</b> ${azuis}` : "",
        pretas ? `<b style="color:#1F2A2E">Insatisfatório:</b> ${pretas}` : ""].filter(Boolean).join(" · ") || "";
      $("dg").querySelectorAll(".face").forEach(fc => fc.onclick = () => {
        const k = fc.dataset.f, at = reg.faces[k];
        // 1× a tratar (vermelho) → 2× tratado (azul) → 3× insatisfatório (preto) → 4× limpa
        if (!at) reg.faces[k] = "Não tratado"; else if (FACE_VERMELHA(at)) reg.faces[k] = "Tratado";
        else if (!FACE_PRETA(at)) reg.faces[k] = "Insatisfatório"; else delete reg.faces[k];
        redesenha(); });
      $("modal").querySelectorAll("[data-est]").forEach(x => x.classList.toggle("on", reg.estados.includes(x.dataset.est)));
      $("dg_marcadas").textContent = reg.estados.length ? "· " + reg.estados.map(e => ROTULO_SIT[e] || e).join(", ") : "";
    };
    redesenha();
    const msg = t => { $("dg_msg").className = "msg erro"; $("dg_msg").textContent = t; };
    let guardado = null;   // marcações guardadas quando escolhe ausente/extraído/incluso

    $("modal").querySelectorAll("[data-est]").forEach(b => b.onclick = async () => {
      if (b.disabled) return;
      const e = b.dataset.est, s = new Set(reg.estados);
      if (s.has(e)){
        s.delete(e);
        if (SIT_EXCLUSIVAS.includes(e) && guardado){   // desfez o "ausente/extraído/incluso": volta o que havia
          reg.estados = [...guardado.estados]; reg.faces = { ...guardado.faces }; reg.raiz = guardado.raiz ? { ...guardado.raiz } : null;
          $("dg_raiz").value = reg.raiz?.tipo || ""; $("dg_raiz_st").value = estadoRaiz(reg.raiz); guardado = null; redesenha(); return;
        }
      } else {
        if (SIT_EXCLUSIVAS.includes(e)){
          const temAlgo = s.size || Object.keys(reg.faces).length || reg.raiz?.tipo;
          if (temAlgo && !SIT_EXCLUSIVAS.some(x => s.has(x))){
            if (!await confirmar(`Marcar como "${e}" apaga as outras marcações deste dente (faces, raiz e situações).\nSe clicar de novo em "${e}", elas voltam. Continuar?`)) return;
            guardado = { estados: [...reg.estados], faces: { ...reg.faces }, raiz: reg.raiz ? { ...reg.raiz } : null };
          }
          s.clear(); reg.faces = {}; reg.raiz = null; $("dg_raiz").value = ""; $("dg_raiz_st").value = "atratar"; }
        else SIT_EXCLUSIVAS.forEach(x => s.delete(x));
        if (e === "Hígido" || e === "Hígido selado") SIT_GRUPO2.forEach(x => s.delete(x));
        if (SIT_GRUPO2.includes(e)){ s.delete("Hígido"); }
        if (e === "Tratamento endodôntico realizado") s.delete("Necessita de tratamento endodôntico");
        if (e === "Necessita de tratamento endodôntico") s.delete("Tratamento endodôntico realizado");
        if (e === "Lesão de furca tratada") s.delete("Possui lesão de furca");
        if (e === "Possui lesão de furca") s.delete("Lesão de furca tratada");
        if (e === "Restaurado com cárie") s.delete("Restaurado");
        s.add(e);
      }
      reg.estados = [...s]; redesenha();
    });
    const lerRaiz = () => { const t = $("dg_raiz").value, st2 = $("dg_raiz_st").value;
      reg.raiz = t ? { tipo: t, tratado: st2 === "tratada", ...(st2 === "insat" ? { insatisfatorio: true } : {}) } : null; redesenha(); };
    if ($("dg_preco")){
      const precoAoVivo = () => { $("dg_preco").innerHTML = $("dg_proc").value ? textoPreco(calcularPreco($("dg_proc").value, $("dg_pag").value)) : ""; };
      $("dg_proc").addEventListener("change", precoAoVivo); $("dg_pag").addEventListener("change", precoAoVivo); precoAoVivo();
      $("dg_outro").onclick = () => { $("dg_outro").classList.add("oculto"); $("dg_pag").classList.remove("oculto"); $("dg_pag").focus(); };
    }
    $("dg_raiz").onchange = lerRaiz; $("dg_raiz_st").onchange = lerRaiz;

    const addProc = async status => {
      const nome = $("dg_proc").value, cfg = listaProcedimentos().find(p => p[0] === nome);
      if (!nome || !cfg) return msg("Escolha o procedimento. Para só registrar a situação do dente, use “Salvar dente”.");
      const vermelhas = Object.keys(reg.faces).filter(f => FACE_A_TRATAR(reg.faces[f]));   // vermelhas (a tratar) e pretas (refazer)
      if (cfg[2] && !vermelhas.length) return msg("Esse procedimento é por face: toque nas faces do dente até ficarem vermelhas (ou pretas, para refazer).");
      const faces = cfg[2] ? vermelhas : [];
      const { error } = await sb.from("procedimentos_odonto").insert({
        cidadao_id: st.cidadaoId, unidade_id: unidade.id, dente: n, faces, procedimento: nome, status, local: "Dente",
        dente_antes: fotoDente(st, n), ...(finOk() ? camposPagador(nome, $("dg_pag")?.value || st.pagador) : {}),
        ...(etapaOk ? { etapa: +$("dg_etapa").value } : {}),
        descricao: $("dg_desc").value.trim() || null,
        atendimento_id: status === "Realizado" ? st.opts.atendimentoId : null,
        realizado_em: status === "Realizado" ? new Date().toISOString() : null });
      if (error) return msg("Erro: " + error.message);
      reg.observacao = $("dg_obs").value.trim();
      aplicarEfeito(reg, nome, status, faces);
      const e2 = await salvarDente(st, n, reg);
      if (e2) return msg("Erro: " + e2.message);
      fecharModal(); montarOdontograma(el, st.cidadaoId, st.opts);
    };
    if ($("dg_fazer")) $("dg_fazer").onclick = () => addProc("Realizado");
    $("dg_planejar").onclick = () => addProc("Planejado");

    $("dg_salvar").onclick = async () => {
      reg.observacao = $("dg_obs").value.trim();
      $("dg_salvar").disabled = true;
      const e = await salvarDente(st, n, reg);
      if (e){ $("dg_salvar").disabled = false; return msg("Erro: " + e.message); }
      fecharModal(); montarOdontograma(el, st.cidadaoId, st.opts);
    };
  }

  // Procedimento por sextante, arcada, outro local ou boca toda
  function abrirProcGeral(el){
    const st = el._odo;
    abrirModal(`<h3>Procedimento</h3><div class="sub">Por sextante, arcada, outro local da boca ou boca toda</div>
      <label>Local</label>
      <div class="seg" id="pg_loc">${["Sextante","Arcada","Outro","Boca toda"].map((l, i) => `<button type="button" data-loc="${l}" class="${i === 3 ? "on" : ""}">${l}</button>`).join("")}</div>
      <div id="pg_det" style="margin-top:8px"></div>
      <label>Procedimentos</label>
      <div class="rapidos" id="pg_lista">${listaProcedimentos().filter(p => !p[1]).map(p => `<button type="button" data-p="${esc(p[0])}">${esc(p[0])}</button>`).join("")}</div>
      ${finOk() && !st.opts.atendimentoId ? `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><div id="pg_preco" class="nada"></div>
        <button type="button" class="link-sutil" id="pg_outro">outro pagador para este item</button>
        <select id="pg_pag" class="sel-pag oculto">${opcoesPagador().map(([k, t]) => `<option value="${k}" ${k === st.pagador ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>` : ""}
      <div id="pg_alerta"></div>
      <label>Descrição da evolução</label><input id="pg_desc" placeholder="Opcional">
      <div id="pg_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button>
        <button class="${st.opts.atendimentoId ? "sec" : ""}" id="pg_plan">Colocar no plano</button>${st.opts.atendimentoId ? `<button class="verde" id="pg_fazer">Realizado hoje</button>` : ""}</div>`, true);
    let local = "Boca toda", escolhidos = [];
    const detalhe = () => {
      $("pg_det").innerHTML = local === "Sextante"
        ? `<div class="grade" style="grid-template-columns:1fr 1fr">${SEXTANTES.map(([s, t]) => `<label class="chk" style="margin:2px 0"><input type="checkbox" name="pg_sx" value="${s}"> <b>${s}</b> · ${t}</label>`).join("")}</div>`
        : local === "Arcada" ? `<label class="chk"><input type="checkbox" name="pg_arc" value="Superior"> Superior (maxila)</label><label class="chk"><input type="checkbox" name="pg_arc" value="Inferior"> Inferior (mandíbula)</label>`
        : local === "Outro" ? `<input id="pg_outro" placeholder="Ex.: língua, palato, mucosa jugal, lábio">` : "";
    };
    // quantidade = nº de sextantes ou arcadas marcados (raspagem em 2 sextantes = 2×)
    const qtd = () => local === "Sextante" ? Math.max(1, document.querySelectorAll('input[name="pg_sx"]:checked').length)
      : local === "Arcada" ? Math.max(1, document.querySelectorAll('input[name="pg_arc"]:checked').length) : 1;
    const precoAoVivo = () => { if (!$("pg_preco")) return;
      if (!escolhidos.length){ $("pg_preco").textContent = "Escolha o procedimento para ver o valor."; return; }
      const itens = escolhidos.map(p => calcularPreco(p, $("pg_pag").value, qtd()));
      $("pg_preco").innerHTML = itens.length === 1 ? textoPreco(itens[0]) : textoPreco(somarPrecos(itens)) + ` <small>(${itens.length} procedimentos)</small>`; };
    $("pg_loc").querySelectorAll("button").forEach(b => b.onclick = () => { local = b.dataset.loc;
      $("pg_loc").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); detalhe(); precoAoVivo(); });
    $("pg_lista").querySelectorAll("button").forEach(b => b.onclick = () => {
      const p = b.dataset.p; escolhidos = escolhidos.includes(p) ? escolhidos.filter(x => x !== p) : [...escolhidos, p];
      b.classList.toggle("on", escolhidos.includes(p)); precoAoVivo(); $("pg_alerta").innerHTML = htmlAlertasProc(escolhidos, st.saude); });
    $("pg_det").addEventListener("change", precoAoVivo);
    if ($("pg_pag")){ $("pg_pag").onchange = precoAoVivo;
      $("pg_outro").onclick = () => { $("pg_outro").classList.add("oculto"); $("pg_pag").classList.remove("oculto"); $("pg_pag").focus(); }; }
    detalhe(); precoAoVivo();
    const salvar = async status => {
      const m = t => { $("pg_msg").className = "msg erro"; $("pg_msg").textContent = t; };
      if (!escolhidos.length) return m("Escolha pelo menos um procedimento.");
      let det = null;
      if (local === "Sextante"){ det = [...document.querySelectorAll('input[name="pg_sx"]:checked')].map(i => i.value).join(", "); if (!det) return m("Marque o(s) sextante(s)."); }
      if (local === "Arcada"){ det = [...document.querySelectorAll('input[name="pg_arc"]:checked')].map(i => i.value).join(" e "); if (!det) return m("Marque a arcada."); }
      if (local === "Outro"){ det = $("pg_outro").value.trim(); if (!det) return m("Escreva o local."); }
      const agora = new Date().toISOString();
      const { error } = await sb.from("procedimentos_odonto").insert(escolhidos.map(p => ({
        cidadao_id: st.cidadaoId, unidade_id: unidade.id, procedimento: p, status,
        local: local === "Boca toda" ? "Geral" : local, local_detalhe: det, descricao: $("pg_desc").value.trim() || null,
        ...(finOk() ? camposPagador(p, $("pg_pag")?.value || st.pagador, qtd()) : {}), ...(etapaOk ? { etapa: etapaSugerida(p) } : {}),
        atendimento_id: status === "Realizado" ? st.opts.atendimentoId : null, realizado_em: status === "Realizado" ? agora : null })));
      if (error) return m("Erro: " + error.message);
      fecharModal(); montarOdontograma(el, st.cidadaoId, st.opts);
    };
    if ($("pg_fazer")) $("pg_fazer").onclick = () => salvar("Realizado");
    $("pg_plan").onclick = () => salvar("Planejado");
  }

  async function realizarPlanejado(el, id){
    const st = el._odo, p = st.procs.find(x => x.id === id);
    const { error } = await sb.from("procedimentos_odonto").update({
      status: "Realizado", realizado_em: new Date().toISOString(), atendimento_id: st.opts.atendimentoId,
      dente_antes: p.dente ? fotoDente(st, p.dente) : null }).eq("id", id);
    if (error){ alert("Erro: " + error.message); return; }
    if (p.dente){
      const base = st.mapa[p.dente] || { estados: [], faces: {} };
      const reg = { estados: [...base.estados], faces: { ...base.faces }, observacao: base.observacao, raiz: base.raiz ? { ...base.raiz } : null };
      aplicarEfeito(reg, p.procedimento, "Realizado", p.faces);
      await salvarDente(st, p.dente, reg);
    }
    montarOdontograma(el, st.cidadaoId, st.opts);
  }

  // ---- Desfazer ----
  // "foto" de um dente como está agora (existia = tinha registro no banco)
  function fotoDente(st, n){
    const r = st.mapa[n];
    return r ? { dente: n, existia: true, estados: r.estados || [], faces: r.faces || {}, raiz: r.raiz || null, observacao: r.observacao || null }
             : { dente: n, existia: false };
  }
  async function restaurarDentes(cidadaoId, fotos){
    const voltar = fotos.filter(f => f.existia), apagar = fotos.filter(f => !f.existia).map(f => f.dente);
    if (voltar.length){
      const { error } = await sb.from("odontograma").upsert(voltar.map(f => ({ cidadao_id: cidadaoId, unidade_id: unidade.id, dente: f.dente,
        estados: f.estados, faces: f.faces, raiz: f.raiz, observacao: f.observacao })), { onConflict: "cidadao_id,dente" });
      if (error) return error;
    }
    if (apagar.length){
      const { error } = await sb.from("odontograma").delete().eq("cidadao_id", cidadaoId).in("dente", apagar);
      if (error) return error;
    }
    return null;
  }

  function escolherAoTirarProtese(arc){
    return new Promise(ok => {
      abrirModal(`<h3>Retirar prótese total ${arc}</h3>
        <div class="sub">Como os dentes de ${arc === "superior" ? "cima" : "baixo"} devem ficar?</div>
        <div class="acoes" style="flex-direction:column;align-items:stretch;gap:8px;margin-top:14px">
          <button class="verde" id="tp_antes">Voltar os dentes como estavam antes (recomendado se marcou sem querer)</button>
          <button class="sec" id="tp_aus">Marcar todos como AUSENTES (o paciente não tem esses dentes)</button>
          <button class="sec" id="tp_canc">Cancelar — manter a prótese total</button></div>
        <div class="nada" style="margin-top:8px">Nas duas opções, aparece o botão "↶ Desfazer" para voltar atrás.</div>`);
      $("tp_antes").onclick = () => { fecharModal(); ok("antes"); };
      $("tp_aus").onclick = async () => { if (!await confirmar(`Confirmar: marcar TODOS os dentes ${arc === "superior" ? "superiores" : "inferiores"} como ausentes?`)) return; fecharModal(); ok("ausentes"); };
      $("tp_canc").onclick = () => { fecharModal(); ok(null); };
    });
  }

  async function desfazerUltima(el){
    const st = el._odo, d = st.geral.desfazer;
    if (!d || !await confirmar(`Desfazer "${d.acao}"?\nO odontograma volta como estava antes dessa ação.`)) return;
    if (d.dentes){ const e = await restaurarDentes(st.cidadaoId, d.dentes); if (e){ alert("Erro: " + e.message); return; } }
    const { error } = await sb.from("odonto_cidadao").upsert({ cidadao_id: st.cidadaoId, unidade_id: unidade.id, ...d.geral, desfazer: null });
    if (error){ alert("Erro: " + error.message); return; }
    montarOdontograma(el, st.cidadaoId, st.opts);
  }

  // × num procedimento: cancelar, voltar para o plano e/ou voltar o dente como estava
  function desfazerProcedimento(el, p){
    const st = el._odo, mudouDente = p.dente && p.dente_antes;
    abrirModal(`<h3>${esc(p.procedimento)}</h3><div class="sub">${esc(textoLocal(p))} · ${esc(p.status)}</div>
      ${mudouDente ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="dp_dente" checked>
        Voltar o dente ${p.dente} como estava antes deste procedimento</label>` : ""}
      <div class="acoes" style="flex-direction:column;align-items:stretch;gap:8px;margin-top:14px">
        ${p.status === "Realizado" ? `<button class="sec" id="dp_plano">Não foi feito — voltar para o plano (a fazer)</button>` : ""}
        <button class="vermelho" id="dp_cancela">Cancelar o procedimento</button>
        <button class="sec" onclick="fecharModal()">Fechar sem mudar nada</button></div>`);
    const fazer = async novoStatus => {
      const voltarDente = mudouDente && $("dp_dente")?.checked;
      const upd = novoStatus === "Planejado" ? { status: "Planejado", realizado_em: null, atendimento_id: null, dente_antes: null } : { status: "Cancelado" };
      const { error } = await sb.from("procedimentos_odonto").update(upd).eq("id", p.id);
      if (error){ alert("Erro: " + error.message); return; }
      if (voltarDente){ const e = await restaurarDentes(st.cidadaoId, [p.dente_antes]); if (e){ alert("Erro: " + e.message); return; } }
      fecharModal(); montarOdontograma(el, st.cidadaoId, st.opts);
    };
    if ($("dp_plano")) $("dp_plano").onclick = () => fazer("Planejado");
    $("dp_cancela").onclick = () => fazer("Cancelado");
  }

  // Foto do odontograma guardada ao finalizar o atendimento (histórico do PEC)
  async function salvarHistoricoOdonto(cidadaoId, atendimentoId){
    const [od, ger] = await Promise.all([
      sb.from("odontograma").select("dente, estados, faces, raiz").eq("cidadao_id", cidadaoId),
      sb.from("odonto_cidadao").select("protese_total_sup, protese_total_inf, aparelho, contencao").eq("cidadao_id", cidadaoId).maybeSingle()
    ]);
    if (od.error) return;
    await sb.from("odontograma_historico").insert({ cidadao_id: cidadaoId, unidade_id: unidade.id, atendimento_id: atendimentoId,
      dentes: od.data, geral: ger.data || {} });
  }

  // ================= IMAGEM PERSONALIZADA DO ODONTOGRAMA =================
  // A imagem deve ter 2 blocos (arcada superior em cima, inferior embaixo), cada um com 16 dentes
  // lado a lado e 3 vistas por dente: superior = vestibular / oclusal / palatina; inferior = lingual / oclusal / vestibular.
  const ORDEM_SUP = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28];
  const ORDEM_INF = [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
  // decídua: mesmo formato, com 10 dentes por arcada (55 → 65 e 85 → 75)
  const ORDEM_DEC_SUP = [55,54,53,52,51,61,62,63,64,65];
  const ORDEM_DEC_INF = [85,84,83,82,81,71,72,73,74,75];
  const ORDENS = { perm: [ORDEM_SUP, ORDEM_INF], dec: [ORDEM_DEC_SUP, ORDEM_DEC_INF] };
  const CV_W = 80, CV_H = 256;                         // tamanho de cada dente desenhado (2x de 40x128)
  const VAGAS = [[0, 100], [104, 152], [156, 256]];    // faixas verticais das 3 vistas no desenho
  let sprite = null;              // o que está valendo agora: { base: Map(dente -> {dados, classe, vista, regiao, caixaCoroa, vagas}) }
  let spritePerm = null, spriteDec = null;   // imagens da unidade (permanente e decídua)
  let padraoPerm = null, padraoDec = null;   // imagens 3D padrão do sistema (bucket privado "odontograma-padrao")
  const BUCKET_PADRAO = "odontograma-padrao";
  let visualUni = "padrao";                  // padrão da unidade: "padrao" (3D do sistema), "personalizada" (imagem da unidade) ou "desenho" (2D)
  let spritePronto = Promise.resolve(null);
  // quem escolheu para si vale; se não escolheu, vale o padrão da unidade
  const VISUAIS = ["padrao", "personalizada", "desenho"];
  const visualOdo = () => VISUAIS.includes(prefs.odontograma_visual) ? prefs.odontograma_visual : visualUni;
  function aplicarSprite(){
    const v = visualOdo(), padrao = v === "padrao";
    if (v === "desenho") return sprite = null;
    // "imagem da unidade": a dentição que a unidade não personalizou usa o 3D padrão do sistema
    const perm = padrao ? padraoPerm : spritePerm || padraoPerm, dec = padrao ? padraoDec : spriteDec || padraoDec;
    if (!perm && !dec) return sprite = null;
    return sprite = { base: new Map([...(perm?.base || []), ...(dec?.base || [])]) };
  }
  const pendentes = new Map();

  function carregarImagem(src){
    return new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
  }

  // ---- 1) Detectar sozinho onde está cada dente e cada vista ----
  function detectarCortes(img, qtd = 16){
    const W = img.width, H = img.height, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, W, H).data;
    const tinta = new Uint8Array(W * H);
    for (let i = 0, j = 0; j < W * H; i += 4, j++){
      const r = px[i], g = px[i+1], b = px[i+2];
      tinta[j] = (r + g + b) / 3 < 236 || (r - b) > 22 ? 1 : 0;
    }
    // trechos contínuos com tinta numa projeção, juntando buracos pequenos
    const trechos = (proj, minimo, juntarAte) => {
      const t = []; let ini = -1;
      for (let k = 0; k <= proj.length; k++){
        const on = k < proj.length && proj[k] >= minimo;
        if (on && ini < 0) ini = k;
        if (!on && ini >= 0){ t.push([ini, k - 1]); ini = -1; }
      }
      const m = [];
      for (const s of t){ if (m.length && s[0] - m[m.length-1][1] <= juntarAte) m[m.length-1][1] = s[1]; else m.push([...s]); }
      return m.filter(s => s[1] - s[0] >= 3);
    };
    // reduz até ficar com "n" grupos juntando os mais próximos
    const reduzir = (grupos, n) => {
      const g = grupos.map(x => [...x]);
      while (g.length > n){
        let mi = 0, md = Infinity;
        for (let k = 0; k < g.length - 1; k++){ const d = g[k+1][0] - g[k][1]; if (d < md){ md = d; mi = k; } }
        g.splice(mi, 2, [g[mi][0], g[mi+1][1]]);
      }
      return g;
    };
    const projY = (x0, x1, y0, y1) => { const p = new Array(y1 - y0 + 1).fill(0);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p[y - y0] += tinta[y * W + x]; return p; };
    const projX = (x0, x1, y0, y1) => { const p = new Array(x1 - x0 + 1).fill(0);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p[x - x0] += tinta[y * W + x]; return p; };

    // arcadas: as duas faixas verticais principais
    let linhas = trechos(projY(0, W-1, 0, H-1), 2, Math.round(H * .015));
    if (linhas.length < 2) throw new Error("Não encontrei as duas arcadas (superior e inferior) na imagem.");
    linhas = reduzir(linhas, 2);
    const res = {};
    [["sup", linhas[0]], ["inf", linhas[1]]].forEach(([nome, [y0, y1]]) => {
      let cols = trechos(projX(0, W-1, y0, y1), 1, Math.round(W * .004));
      if (cols.length < qtd) throw new Error(`Na arcada ${nome === "sup" ? "superior" : "inferior"} encontrei só ${cols.length} dentes (precisa de ${qtd}).`);
      cols = reduzir(cols, qtd);
      res[nome] = cols.map(([x0, x1]) => {
        let vs = trechos(projY(x0, x1, y0, y1), 1, 2).map(([a, b]) => [a + y0, b + y0]);
        if (vs.length < 3) throw new Error("Algum dente não tem as 3 vistas separadas (vestibular, oclusal e palatina/lingual).");
        vs = reduzir(vs, 3);
        return vs.map(([a, b]) => {   // aperta a largura de cada vista
          const p = projX(x0, x1, a, b); let l = 0, r = p.length - 1;
          while (l < r && !p[l]) l++; while (r > l && !p[r]) r--;
          return { x: x0 + l, y: a, w: r - l + 1, h: b - a + 1 };
        });
      });
    });
    return res;
  }

  // ---- 2) Montar a base de cada dente (sem fundo, com mapa de coroa/raiz/faces) ----
  function recortarSemFundo(img, r){
    const c = document.createElement("canvas"), pad = 2;
    c.width = r.w + pad*2; c.height = r.h + pad*2;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, r.x, r.y, r.w, r.h, pad, pad, r.w, r.h);
    const d = ctx.getImageData(0, 0, c.width, c.height), p = d.data, W = c.width, H = c.height;
    // apaga só o branco que encosta na borda (o esmalte branco do meio do dente fica)
    const branco = i => p[i] > 232 && p[i+1] > 232 && p[i+2] > 232 && Math.max(p[i],p[i+1],p[i+2]) - Math.min(p[i],p[i+1],p[i+2]) < 14;
    const visto = new Uint8Array(W * H), fila = [];
    for (let x = 0; x < W; x++){ fila.push(x, x + (H-1)*W); }
    for (let y = 0; y < H; y++){ fila.push(y*W, y*W + W-1); }
    while (fila.length){
      const k = fila.pop(); if (visto[k]) continue; visto[k] = 1;
      if (!branco(k*4)) continue;
      p[k*4+3] = 0;
      const x = k % W, y = (k / W) | 0;
      if (x > 0) fila.push(k-1); if (x < W-1) fila.push(k+1); if (y > 0) fila.push(k-W); if (y < H-1) fila.push(k+W);
    }
    // suaviza a borda
    for (let k = 0; k < W*H; k++) if (p[k*4+3] && branco(k*4)){
      const x = k % W, y = (k / W) | 0;
      const viz = [k-1, k+1, k-W, k+W].filter(v => v >= 0 && v < W*H && (v % W !== 0 || x !== W-1));
      if (viz.some(v => p[v*4+3] === 0)) p[k*4+3] = 120;
    }
    ctx.putImageData(d, 0, 0);
    return c;
  }

  function montarBase(img, cortes, [ordemSup, ordemInf] = ORDENS.perm){
    const base = new Map();
    // UMA escala para as 3 vistas e as 2 arcadas → tudo fica na proporção real da imagem
    const todos = [...cortes.sup, ...cortes.inf];
    const maxW = Math.max(...todos.flatMap(t => t.map(r => r.w)));
    const maxH = [0,1,2].map(v => Math.max(...todos.map(t => t[v].h)));
    const GAP = 6, s = Math.min((CV_W - 4) / maxW, (CV_H - 2*GAP) / (maxH[0] + maxH[1] + maxH[2]));
    const h0 = maxH[0]*s, h1 = maxH[1]*s, h2 = maxH[2]*s, sobra = (CV_H - 2*GAP - h0 - h1 - h2) / 2;
    const VG = [[0, h0 + sobra], [h0 + sobra + GAP, h0 + sobra + GAP + h1], [h0 + sobra + 2*GAP + h1, CV_H]];
    base.vagas = VG;
    [["sup", ordemSup], ["inf", ordemInf]].forEach(([arc, ordem]) => {
      const esc = [s, s, s];
      ordem.forEach((n, i) => {
        const c = document.createElement("canvas"); c.width = CV_W; c.height = CV_H;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        const rects = [];
        cortes[arc][i].forEach((r, v) => {
          const peca = recortarSemFundo(img, r), w = peca.width * esc[v], h = peca.height * esc[v];
          const x = (CV_W - w) / 2, [a, b] = VG[v];
          const y = v === 0 ? b - h : v === 2 ? a : a + (b - a - h) / 2;   // coroa sempre virada pro meio
          ctx.drawImage(peca, x, y, w, h); rects.push({ x, y, w, h });
        });
        const dados = ctx.getImageData(0, 0, CV_W, CV_H), p = dados.data;
        const classe = new Uint8Array(CV_W * CV_H), vista = new Uint8Array(CV_W * CV_H), regiao = new Uint8Array(CV_W * CV_H);
        const caixaCoroa = [null, null, null];
        for (let k = 0; k < CV_W * CV_H; k++){
          const i = k * 4; if (p[i+3] < 30) continue;
          const y = (k / CV_W) | 0, x = k % CV_W;
          const v = y < VG[1][0] - GAP/2 ? 0 : y < VG[2][0] - GAP/2 ? 1 : 2;
          const r = p[i], g = p[i+1], b = p[i+2];
          const raiz = v !== 1 && (r - b) > 38 && r > 140;
          classe[k] = raiz ? 2 : 1; vista[k] = v;
          if (!raiz){ const cc = caixaCoroa[v] || (caixaCoroa[v] = [x, y, x, y]);
            cc[0] = Math.min(cc[0], x); cc[1] = Math.min(cc[1], y); cc[2] = Math.max(cc[2], x); cc[3] = Math.max(cc[3], y); }
          if (v === 1){   // 5 regiões da vista oclusal
            const R = rects[1], u = (x - R.x) / R.w - .5, t = (y - R.y) / R.h - .5;
            regiao[k] = (Math.abs(u) < .17 && Math.abs(t) < .17) ? 5 : Math.abs(u) > Math.abs(t) ? (u < 0 ? 3 : 4) : (t < 0 ? 1 : 2);
          }
        }
        base.set(n, { dados, classe, vista, regiao, caixaCoroa, vagas: VG });
      });
    });
    return base;
  }

  // tipo: "perm" (16 dentes por arcada) ou "dec" (10 dentes por arcada)
  async function prepararSprite(src, cortes, tipo = "perm"){
    const img = await carregarImagem(src), ordens = ORDENS[tipo];
    if (!cortes) cortes = detectarCortes(img, ordens[0].length);
    return { img, cortes, base: montarBase(img, cortes, ordens) };
  }

  // ---- 3) Desenhar um dente usando a imagem ----
  const hexRGB = h => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16));
  function pintarDenteImagem(canvas, n, reg){
    const b = sprite.base.get(n); if (!b) return;
    const faces = reg?.faces || {}, pf = posFaces(n), v = visual(reg);
    const ctx = canvas.getContext("2d");
    const out = new ImageData(new Uint8ClampedArray(b.dados.data), CV_W, CV_H), p = out.data;
    const corFace = f => !v.proteseTotal && COR_FACE[faces[f]] ? COR_FACE[faces[f]] : null;   // hex
    const corV = [corFace(pf.topo), null, corFace(pf.baixo)];
    const corReg = [null, pf.topo, pf.baixo, pf.esq, pf.dir, "O"].map(f => f && corFace(f));
    const canalHex = v.raizCor, canal = canalHex ? hexRGB(canalHex) : null;
    // estilo acadêmico: descobre a borda de cada face (pixel com vizinho de outra face ou fundo, até 2 px)
    const fid = new Int16Array(CV_W * CV_H).fill(-1);
    for (let k = 0; k < CV_W * CV_H; k++){ const cl = b.classe[k]; if (cl) fid[k] = cl === 2 ? 20 : b.vista[k] === 1 ? b.regiao[k] : 10 + b.vista[k]; }
    const naBorda = k => { const x = k % CV_W, y = (k / CV_W) | 0, f = fid[k];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++){ const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= CV_W || yy >= CV_H || fid[yy * CV_W + xx] !== f) return true; }
      return false; };
    const pintar = (i, k, hex, forca) => contorno(hex) ? tingir(i, hexRGB(hex), naBorda(k) ? .95 : .08) : tingir(i, hexRGB(hex), forca);
    const impl = v.implante, resto = v.resto, coroa = v.coroa;
    const tingir = (i, cor, forca) => { const lum = (p[i] + p[i+1] + p[i+2]) / 765;
      for (let c = 0; c < 3; c++) p[i+c] = p[i+c] * (1 - forca) + cor[c] * (.45 + .55 * lum) * forca; };
    for (let k = 0; k < CV_W * CV_H; k++){
      const cl = b.classe[k]; if (!cl) continue; const i = k * 4;
      if (cl === 1){
        if (resto){ p[i+3] = 0; continue; }
        const cor = b.vista[k] === 1 ? corReg[b.regiao[k]] : corV[b.vista[k]];
        if (cor) pintar(i, k, cor, .78);
        else if (v.proteseTotal) tingir(i, [242, 201, 166], .6);
      } else {
        if (canal) pintar(i, k, canalHex, .75);
        else if (impl) tingir(i, [150, 170, 205], .7);
      }
    }
    ctx.clearRect(0, 0, CV_W, CV_H);
    ctx.globalAlpha = v.ausente ? .16 : v.incluso ? .45 : 1;
    const tmp = document.createElement("canvas"); tmp.width = CV_W; tmp.height = CV_H;
    tmp.getContext("2d").putImageData(out, 0, 0); ctx.drawImage(tmp, 0, 0);
    ctx.globalAlpha = 1;
    // marcações por cima (coordenadas 2x do desenho padrão 40x128)
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const X = (cor, w) => { ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.beginPath();
      ctx.moveTo(14, 68); ctx.lineTo(66, 188); ctx.moveTo(66, 68); ctx.lineTo(14, 188); ctx.stroke(); };
    if (v.extracao) X("#D9534F", 6);
    if (v.ausente) X(corAusente(v), 4.5);
    if (v.letras.length || v.proteseTotal){   // siglas sobre a coroa
      const y = superior(n) ? b.vagas[0][1] - 10 : b.vagas[2][0] + 18;
      const txt = v.proteseTotal ? "PT" : v.letras.slice(0, 2).map(l => l[0]).join(" ") + (v.letras.length > 2 ? "+" : "");
      const cor = v.proteseTotal ? "#a0603a" : v.letras[0][1];
      ctx.font = "800 15px Arial"; const w = Math.max(26, ctx.measureText(txt).width + 12);
      ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.strokeStyle = cor; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(40 - w/2, y - 15, w, 20, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = cor; ctx.textAlign = "center"; ctx.fillText(txt, 40, y);
    }
    if (coroa){ ctx.strokeStyle = "#3A70C9"; ctx.lineWidth = 3.5;
      b.caixaCoroa.forEach(c => { if (c){ ctx.beginPath(); ctx.roundRect(c[0]-3, c[1]-3, c[2]-c[0]+6, c[3]-c[1]+6, 8); ctx.stroke(); } }); }
    if (impl){ ctx.strokeStyle = "#3A70C9"; ctx.lineWidth = 2;
      for (const y of [16, 30, 44, 58, 72]){ ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(50, y - 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(30, 256 - y); ctx.lineTo(50, 252 - y); ctx.stroke(); } }
    if (v.fratura){ ctx.strokeStyle = "#D9534F"; ctx.lineWidth = 4;
      for (const y0 of [76, 168]){ ctx.beginPath(); ctx.moveTo(22, y0); ctx.lineTo(36, y0+12); ctx.lineTo(44, y0+4); ctx.lineTo(58, y0+16); ctx.stroke(); } }
  }

  // Desenho de um dente: usa a imagem da unidade se houver; senão, o desenho padrão
  function htmlDente(n, reg){
    if (!sprite || !sprite.base.has(n)) return svgDenteAnat(n, reg);
    const id = "cv" + (++uidSvg); pendentes.set(id, [n, reg]);
    return `<canvas id="${id}" class="cv-dente" width="${CV_W}" height="${CV_H}"></canvas>`;
  }
  function pintarPendentes(){
    for (const [id, [n, reg]] of pendentes){ const c = document.getElementById(id); if (c) pintarDenteImagem(c, n, reg); }
    pendentes.clear();
  }

  async function carregarConfigUnidade(){
    sprite = spritePerm = spriteDec = null;
    const lida = Promise.resolve(sb.from("configuracoes_unidade").select("*").eq("unidade_id", unidade.id).maybeSingle());   // lê 1 vez só
    configPronto = lida.then(({ data }) => {
      escalaColuna = !!data && "agenda_escala" in data;
      const e = data?.agenda_escala;
      escalaAgenda = e && Array.isArray(e.dias) && e.dias.length === 7 && Array.isArray(e.turnos) ? e : null;
      aparUni = data?.aparencia || {}; gravarLocal("po_apar", aparUni); aplicarBloqFora();
      PASSO = 30;
      logoUni = data?.logo || null; tipoUni = "Consultório";
      document.body.classList.toggle("modo-sus", tipoUni === "Unidade de saúde");
      aplicarAparencia(); mostrarIdentidade();
    });
    spritePronto = (async () => {
      const { data } = await lida;
      estiloOdo = data?.odontograma_estilo === "Acadêmico" ? "Acadêmico" : "PEC";
      visualUni = VISUAIS.includes(data?.odontograma_padrao_visual) ? data.odontograma_padrao_visual : "padrao";
      const ler = async (src, cortes, tipo) => {
        if (!src) return null;
        try { return await prepararSprite(src, cortes, tipo); }
        catch(e){ console.warn("Imagem do odontograma inválida:", e); return null; }
      };
      // padrão do sistema: arquivo privado no Supabase, baixado só por quem está logado
      const padraoLer = async (arq, tipo) => {
        try {
          const { data: blob, error } = await sb.storage.from(BUCKET_PADRAO).download(arq);
          if (error || !blob) return null;
          return await prepararSprite(URL.createObjectURL(blob), null, tipo);
        } catch(e){ console.warn("Imagem 3D padrão indisponível:", e); return null; }
      };
      [spritePerm, spriteDec, padraoPerm, padraoDec] = await Promise.all([
        ler(data?.odontograma_imagem, data?.odontograma_cortes, "perm"),
        ler(data?.odontograma_imagem_decidua, data?.odontograma_cortes_decidua, "dec"),
        padraoLer("perm.webp", "perm"), padraoLer("dec.webp", "dec")]);
      return aplicarSprite();
    })();
    return spritePronto;
  }

  // legenda conforme o estilo escolhido
  function htmlLegendaOdo(){
    const ac = estiloOdo === "Acadêmico";
    const q = (c, cheio) => `<i style="background:${cheio ? c : "#fff"};border:2px solid ${c}"></i>`;
    return `<div class="odo-leg" title="Passe o mouse sobre um dente para ver a situação; clique para ver e editar os detalhes.">
      <span>${q("#D9534F", !ac)}A tratar</span><span>${q("#3A70C9", true)}Tratado</span><span>${q(COR_PRETA, !ac)}Insatisfatório</span></div>`;
  }

  // ================= CONFIGURAÇÕES =================
  let previaSprite = null, previaURL = null;

  // ================= CONFIGURAÇÕES (engrenagem) =================
  let cfgAba = "aparencia";
  function atalhoAgendaCfg(){ cfgAba = "agenda"; abrirAba("config"); }
  async function abrirConfig(){
    const abas = [["aparencia", "Aparência"]];
    if (usuario.adminUni) abas.push(["agenda", "Agenda"], ["consultorio", "Consultório"], ["precos", "Procedimentos e preços"], ["odonto", "Odontograma"]);
    if (usuario.chefe) abas.push(["equipe", "Equipe"]);
    if (usuario.admin) abas.push(["usuarios", "Usuários"]);
    if (!abas.some(a => a[0] === cfgAba)) cfgAba = "aparencia";
    $("abaConfig").innerHTML = `<div class="barra"><h2>Configurações</h2>
        ${minhasLots.length > 1 ? `<button class="sec" onclick="mostrar('telaUnidade')">Trocar consultório</button>` : ""}
        <button class="sec" onclick="sair()">Sair</button></div>
      <div class="cfg-abas">${abas.map(([k, t]) => `<button data-cfa="${k}" class="${k === cfgAba ? "on" : ""}">${t}${k === "usuarios" || k === "equipe"
        ? ` <span class="cont">${(k === "usuarios" ? pedidosAdmin : pedidosEquipe) || ""}</span>` : ""}</button>`).join("")}</div>
      <div id="cfg_corpo" class="${["precos", "odonto", "usuarios", "equipe"].includes(cfgAba) ? "" : "cfg-sec"}"><div class="vazio">Carregando...</div></div>`;
    $("abaConfig").querySelectorAll("[data-cfa]").forEach(b => b.onclick = () => { cfgAba = b.dataset.cfa; abrirConfig(); });
    await ({ aparencia: cfgAparencia, agenda: cfgAgenda, consultorio: cfgConsultorio, precos: cfgPrecos, odonto: cfgOdonto,
             equipe: cfgEquipe, usuarios: () => abrirPedidos($("cfg_corpo")) })[cfgAba]();
  }
  const opcoes = (lista, atual, attr, extra = () => "") => lista.map(([v, t]) =>
    `<button class="opc ${String(v) === String(atual) ? "on" : ""}" ${attr}="${esc(String(v))}" ${extra(v)}>${t}</button>`).join("");
  const msgCfg = (id, t, ok) => { const el = $(id); if (!el) return; el.className = "msg " + (ok ? "ok" : "erro"); el.textContent = t; };

  // ---- Aparência: de cada pessoa ----
  function cfgAparencia(){
    carregarFontes(FONTES);
    const cor = corPessoa(), dest = destPessoa();
    const pal = PALETAS.find(p => p.cor.toLowerCase() === cor.toLowerCase() && p.destaque.toLowerCase() === dest.toLowerCase());
    $("cfg_corpo").innerHTML = `<div class="bloco">
      <div class="cfg-linha"><span>Foto</span><div><div class="foto-prev">${htmlAvatar(usuario.nome, usuario.foto)}</div>
        <label class="arq">Escolher foto<input type="file" id="ap_foto" accept="image/*" style="display:none"></label>
        ${usuario.foto ? `<button class="sec" id="ap_semfoto">Tirar foto</button>` : ""}</div></div>
      <div class="cfg-linha"><span>Tema</span><div>${opcoes([["Claro", "Claro"], ["Escuro", "Escuro"], ["Automático", "Automático"]], prefs.tema || "Claro", "data-tema")}</div></div>
      <div class="cfg-linha"><span>Cores</span><div>${PALETAS.map(p => `<button class="opc paleta ${pal === p ? "on" : ""}" data-pal="${p.nome}">
          <i style="background:${p.cor}"></i><i style="background:${p.destaque}"></i>${p.nome}</button>`).join("")}
        <button class="opc paleta ${pal ? "" : "on"}" id="ap_pers"><i style="background:${cor}"></i><i style="background:${dest}"></i>Personalizada</button></div></div>
      <div class="cfg-linha ${pal ? "oculto" : ""}" id="ap_pers_box"><span>Personalizada</span><div>
        <label class="chk" style="margin:0">Principal <input type="color" id="ap_cor" value="${cor}" style="width:46px;height:34px;padding:2px;margin:0"></label>
        <label class="chk" style="margin:0 0 0 12px">Destaque <input type="color" id="ap_dest" value="${dest}" style="width:46px;height:34px;padding:2px;margin:0"></label></div></div>
      <div class="cfg-linha"><span>Fonte</span><div>${opcoes(FONTES.map(f => [f, f]), prefs.fonte || "Poppins", "data-fonte",
        v => `style="font-family:'${v}',sans-serif"`).replace(/class="opc /g, 'class="opc opc-fonte ')}</div></div>
      <div class="cfg-linha"><span>Tamanho da letra</span><div>${opcoes([["Menor", "Menor"], ["Normal", "Normal"], ["Maior", "Maior"]], prefs.letra || "Normal", "data-letra")}</div></div>
      <div class="cfg-linha"><span>Pronome</span><div>${opcoes([["Ele", "Ele (Cirurgião-dentista)"], ["Ela", "Ela (Cirurgiã-dentista)"]], prefs.pronome || "", "data-pron")}
        <small style="display:block;width:100%;color:var(--suave);margin-top:4px">Aparece na emissão dos seus documentos, como o orçamento.</small></div></div>
      <div class="cfg-linha"><span>Dentes do odontograma</span><div>${opcoes([["", "Padrão do consultório"], ["padrao", "Imagem 3D padrão"], ["personalizada", "Imagem da unidade"], ["desenho", "Desenho 2D"]],
        prefs.odontograma_visual || "", "data-odov")}
        <small style="display:block;width:100%;color:var(--suave);margin-top:4px">Vale só para você, na dentição permanente e na decídua.
          O padrão do consultório hoje é: ${({ padrao: "imagem 3D padrão", personalizada: "imagem da unidade", desenho: "desenho 2D" })[visualUni]}.</small></div></div>
      <div id="ap_msg" class="msg"></div></div>`;
    const salvar = async () => {
      gravarLocal("po_prefs", prefs); aplicarAparencia(); cfgAparencia();
      const { error } = await sb.rpc("salvar_preferencias", { p_pref: prefs });
      if (error) msgCfg("ap_msg", "Ficou salvo só neste computador. Para valer em qualquer lugar, rode o modulo20_personalizacao.sql no Supabase.");
    };
    $("cfg_corpo").querySelectorAll("[data-tema]").forEach(b => b.onclick = () => { prefs.tema = b.dataset.tema; salvar(); });
    $("cfg_corpo").querySelectorAll("[data-fonte]").forEach(b => b.onclick = () => { prefs.fonte = b.dataset.fonte; salvar(); });
    $("cfg_corpo").querySelectorAll("[data-letra]").forEach(b => b.onclick = () => { prefs.letra = b.dataset.letra; salvar(); });
    $("cfg_corpo").querySelectorAll("[data-pron]").forEach(b => b.onclick = () => { prefs.pronome = b.dataset.pron; salvar(); });
    $("cfg_corpo").querySelectorAll("[data-odov]").forEach(b => b.onclick = () => {
      if (b.dataset.odov) prefs.odontograma_visual = b.dataset.odov; else delete prefs.odontograma_visual;
      spritePronto = spritePronto.then(aplicarSprite); salvar(); });
    $("cfg_corpo").querySelectorAll("[data-pal]").forEach(b => b.onclick = () => { const p = PALETAS.find(x => x.nome === b.dataset.pal); prefs.cor = p.cor; prefs.destaque = p.destaque; salvar(); });
    $("ap_pers").onclick = () => $("ap_pers_box").classList.remove("oculto");
    $("ap_cor").onchange = $("ap_dest").onchange = () => { prefs.cor = $("ap_cor").value; prefs.destaque = $("ap_dest").value; salvar(); };
    const salvarFoto = async foto => {
      const { error } = await sb.rpc("salvar_foto", { p_foto: foto });
      if (error) return msgCfg("ap_msg", "Para salvar a foto, rode o modulo20_personalizacao.sql no Supabase.");
      usuario.foto = foto; mostrarIdentidade(); cfgAparencia();
    };
    $("ap_foto").onchange = async e => { const f = e.target.files[0]; if (!f) return;
      try { salvarFoto(await reduzirImagem(f, 240, true)); } catch(x){ msgCfg("ap_msg", "Não consegui ler essa imagem."); } };
    if ($("ap_semfoto")) $("ap_semfoto").onclick = () => salvarFoto(null);
  }

  // ---- Consultório: nome, logo, cores e tipo ----
  function cfgConsultorio(){
    $("cfg_corpo").innerHTML = `<div class="bloco">
      <div class="cfg-linha"><span>Nome</span><div><input id="co_nome" value="${esc(unidade.nome)}" maxlength="120" style="flex:1;margin:0;min-width:220px"></div></div>
      <div class="cfg-linha"><span>Endereço</span><div><input id="co_end" value="${esc(aparUni.endereco || "")}" maxlength="200" placeholder="Rua, número, bairro, cidade" style="flex:1;margin:0;min-width:220px"></div></div>
      <div class="cfg-linha"><span>Logo</span><div><div class="logo-prev" id="co_logoprev"></div>
        <label class="arq">Escolher logo<input type="file" id="co_logo" accept="image/*" style="display:none"></label>
        <button class="sec" id="co_semlogo">Tirar logo</button></div></div>
      <div id="co_msg" class="msg"></div>
      <div class="acoes"><button id="co_salvar">Salvar</button></div></div>`;
    const salvar = async mud => {
      const { error } = await sb.from("configuracoes_unidade").upsert({ unidade_id: unidade.id, ...mud });
      if (error){ msgCfg("co_msg", /aparencia|logo|tipo/.test(error.message) ? "Rode o modulo20_personalizacao.sql no Supabase." : "Erro: " + error.message); return false; }
      return true;
    };
    // a logo escolhida fica só na prévia até clicar em Salvar
    let logoNova = logoUni;
    const mostrarLogo = () => {
      $("co_logoprev").innerHTML = logoNova ? `<img src="${logoNova}" alt="">` : "sem logo";
      $("co_semlogo").style.display = logoNova ? "" : "none";
    };
    mostrarLogo();
    $("co_logo").onchange = async e => { const f = e.target.files[0]; if (!f) return;
      try { logoNova = await reduzirImagem(f, 480, false); mostrarLogo(); msgCfg("co_msg", "Clique em Salvar para guardar a nova logo.", true); }
      catch(x){ msgCfg("co_msg", "Não consegui ler essa imagem."); }
      e.target.value = ""; };
    $("co_semlogo").onclick = () => { logoNova = null; mostrarLogo(); };
    // um só botão: salva apenas o que mudou (nome, endereço e/ou logo)
    $("co_salvar").onclick = async () => {
      const nome = $("co_nome").value.trim(); if (!nome) return msgCfg("co_msg", "Informe o nome.");
      const endereco = $("co_end").value.trim().replace(/\s+/g, " ");   // vai na mensagem de WhatsApp da consulta
      const mudouNome = nome !== unidade.nome, mudouEnd = endereco !== (aparUni.endereco || ""), mudouLogo = logoNova !== logoUni;
      if (!mudouNome && !mudouEnd && !mudouLogo) return msgCfg("co_msg", "Nada foi alterado.", true);
      const bt = $("co_salvar"); bt.disabled = true;
      try {
        if (mudouNome){
          const { data, error } = await sb.from("unidades").update({ nome }).eq("id", unidade.id).select("id");
          if (error || !data?.length) return msgCfg("co_msg", error ? "Erro: " + error.message : "Só o administrador pode mudar o nome.");
          unidade.nome = nome; $("topoUnidade").textContent = nome;
        }
        if (mudouEnd || mudouLogo){
          const mud = {}, apar = { ...aparUni, endereco };
          if (mudouEnd) mud.aparencia = apar;
          if (mudouLogo) mud.logo = logoNova;
          if (!(await salvar(mud))) return;
          if (mudouEnd){ aparUni = apar; gravarLocal("po_apar", aparUni); aplicarBloqFora(); }
          if (mudouLogo){ logoUni = logoNova; mostrarIdentidade(); }
        }
        msgCfg("co_msg", "Alterações salvas." + (mudouLogo && logoUni ? " A logo aparecerá nos documentos impressos." : ""), true);
      } finally { bt.disabled = false; }
    };
    $("cfg_corpo").querySelectorAll("[data-tipo]").forEach(b => b.onclick = async () => {
      if (!(await salvar({ tipo: b.dataset.tipo }))) return;
      tipoUni = b.dataset.tipo; document.body.classList.toggle("modo-sus", tipoUni === "Unidade de saúde"); cfgConsultorio();
    });
  }

  // ---- Agenda: escala por turnos e opções ----
  function cfgAgenda(rascunho){
    const e = rascunho || JSON.parse(JSON.stringify(escala()));
    const ordem = [...Array(7)].map((_, i) => (i + primeiroDia()) % 7);
    $("cfg_corpo").innerHTML = `<div class="bloco"><h4><span>Escala de atendimento</span></h4>
        <table class="tab-turnos"><tr><th>Dia</th>${TURNOS.map(t => `<th>${t}</th>`).join("")}</tr>
          ${ordem.map(d => `<tr><td>${DIAS_NOME[d]}</td>${TURNOS.map((_, i) => `<td><input type="checkbox" data-d="${d}" data-t="${i}" ${e.dias[d][i] ? "checked" : ""}></td>`).join("")}</tr>`).join("")}</table>
        <label style="margin-top:16px">Horário de cada turno</label>
        ${TURNOS.map((t, i) => `<div class="turno-hr"><span>${t}</span><input type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" data-ti="${i}" value="${e.turnos[i].ini}"><span style="text-align:center">às</span><input type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" data-tf="${i}" value="${e.turnos[i].fim}"></div>`).join("")}
      </div>
      <div class="bloco">
        <div class="cfg-linha"><span>Semana começa</span><div>${opcoes([[0, "Domingo"], [1, "Segunda"]], primeiroDia(), "data-ini")}</div></div>
        <div class="cfg-linha"><span>Dias sem atendimento</span><div>${opcoes([[0, "Mostrar"], [1, "Esconder"]], aparUni.esconderDias ? 1 : 0, "data-esc")}</div></div>
        <div class="cfg-linha"><span>Fora do expediente</span><div>${opcoes([[0, "Avisar, mas permite agendar"], [1, "Bloquear agendamento"]], aparUni.bloquearForaExpediente ? 1 : 0, "data-bloq")}</div></div>
      </div>
      <div id="ea_msg" class="msg"></div>
      <div class="acoes acoes-escala"><button class="sec" id="ea_padrao">Restaurar padrão</button><button id="ea_ok">Salvar</button></div>`;
    // Máscara de digitação HH:MM nos campos de texto de horário
    const aplicarMascaraHora = inp => {
      inp.addEventListener("input", ev => {
        let v = inp.value.replace(/\D/g, "").slice(0, 4);
        if (v.length >= 3) v = v.slice(0,2) + ":" + v.slice(2);
        inp.value = v;
      });
      inp.addEventListener("blur", () => {
        const m = inp.value.match(/^(\d{1,2}):(\d{2})$/);
        if (m) {
          const h = Math.min(23, +m[1]), mn = Math.min(59, +m[2]);
          inp.value = String(h).padStart(2,"0") + ":" + String(mn).padStart(2,"0");
        }
      });
    };
    $("cfg_corpo").querySelectorAll("[data-ti],[data-tf]").forEach(aplicarMascaraHora);

    const ler = () => {
      $("cfg_corpo").querySelectorAll("[data-d]").forEach(c => e.dias[+c.dataset.d][+c.dataset.t] = c.checked ? 1 : 0);
      $("cfg_corpo").querySelectorAll("[data-ti]").forEach(c => e.turnos[+c.dataset.ti].ini = c.value);
      $("cfg_corpo").querySelectorAll("[data-tf]").forEach(c => e.turnos[+c.dataset.tf].fim = c.value);
    };
    const op = { inicioSemana: primeiroDia(), esconderDias: !!aparUni.esconderDias, bloquearForaExpediente: !!aparUni.bloquearForaExpediente };
    const marcar = (attr, k, conv) => $("cfg_corpo").querySelectorAll(`[${attr}]`).forEach(b => b.onclick = () => {
      op[k] = conv(b.getAttribute(attr)); $("cfg_corpo").querySelectorAll(`[${attr}]`).forEach(x => x.classList.toggle("on", x === b)); });
    marcar("data-ini", "inicioSemana", Number); marcar("data-esc", "esconderDias", v => v === "1"); marcar("data-bloq", "bloquearForaExpediente", v => v === "1");
    $("ea_padrao").onclick = () => cfgAgenda(JSON.parse(JSON.stringify(ESCALA_PADRAO)));
    $("ea_ok").onclick = async () => {
      ler();
      const ruim = e.turnos.findIndex(t => !t.ini || !t.fim || t.ini >= t.fim);
      if (ruim >= 0) return msgCfg("ea_msg", `Confira o horário do turno da ${TURNOS[ruim].toLowerCase()}.`);
      $("ea_ok").disabled = true;
      const apar = { ...aparUni, ...op };
      const { error } = await sb.from("configuracoes_unidade").upsert({ unidade_id: unidade.id, agenda_escala: e, aparencia: apar });
      $("ea_ok").disabled = false;
      if (error) return msgCfg("ea_msg", /agenda_escala|aparencia/.test(error.message) ? "Rode o modulo20_personalizacao.sql no Supabase." : "Erro: " + error.message);
      escalaAgenda = e; aparUni = apar; gravarLocal("po_apar", aparUni); aplicarBloqFora();
      msgCfg("ea_msg", "Salvo.", true);
    };
  }

  // ---- Procedimentos e preços ----
  async function cfgPrecos(){
    $("cfg_corpo").innerHTML = '<div id="cfg_fin"></div>';
    const erro = await carregarDadosFin();
    erro ? mostrarErroFin(erro) : desenharConfigFin();
  }

  // ---- Odontograma ----
  async function cfgOdonto(){
    await spritePronto;
    // uma seção de imagem para cada dentição
    const secImg = (tipo) => { const perm = tipo === "perm", tem = !!(perm ? spritePerm : spriteDec);
      return `<h4 style="margin-top:18px"><span>${perm ? "Imagem dos dentes permanentes" : "Imagem dos dentes decíduos"}</span></h4>
        <p style="font-size:13px;margin:4px 0 10px">Escolha uma imagem com os dentes ${perm ? "permanentes" : "decíduos"} para o odontograma de <b>${esc(unidade.nome)}</b>.
          Hoje está usando: <b>${tem ? "a imagem da sua unidade" : "o padrão escolhido abaixo"}</b>.</p>
        <div class="nada" style="line-height:1.6">Como a imagem precisa estar:
          fundo branco · arcada <b>superior em cima</b> e <b>inferior embaixo</b> · ${perm ? 16 : 10} dentes lado a lado em cada uma, na ordem
          ${perm ? "18 → 28 e 48 → 38" : "55 → 65 e 85 → 75"} · 3 vistas por dente (superior: vestibular, oclusal, palatina; inferior: lingual, oclusal, vestibular) ·
          dentes sem marcações coloridas e sem textos. Use só imagens que você criou ou tem licença para usar.</div>
        <div class="acoes" style="justify-content:flex-start">
          <label class="sec" style="display:inline-block;margin:0;padding:10px 14px;border:1px solid var(--borda);border-radius:8px;color:var(--azul);font-weight:600;font-size:13px;cursor:pointer">
            Escolher imagem<input type="file" data-arq="${tipo}" accept="image/png,image/jpeg,image/webp" style="display:none"></label>
          ${tem ? `<button class="sec" data-padrao="${tipo}">Remover a imagem da unidade</button>` : ""}
        </div>
        <div id="cfg_msg_${tipo}" class="msg"></div>
        <div id="cfg_previa_${tipo}"></div>`; };
    $("cfg_corpo").innerHTML = `
      <div class="bloco">
        <h4><span>Odontograma</span></h4>
        <label style="margin-top:0">Estilo das cores</label>
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          <div class="seg" id="cfg_estilo">${[["PEC","PEC (pintado)"],["Acadêmico","Acadêmico (contorno)"]].map(([k, t]) =>
            `<button data-estilo="${k}" class="${estiloOdo === k ? "on" : ""}">${t}</button>`).join("")}</div>
          <span id="cfg_estilo_msg" class="msg" style="margin:0"></span></div>
        <div class="nada" style="margin-top:6px">${estiloOdo === "Acadêmico"
          ? "Acadêmico: <b>azul pintado</b> = tratado/satisfatório · <b>vermelho só contorno</b> = a tratar · <b>preto só contorno</b> = insatisfatório e ausente."
          : "PEC: <b>vermelho</b> = a tratar · <b>azul</b> = tratado · <b>preto</b> = insatisfatório, tudo pintado."}</div>
        <div id="cfg_estilo_prev" class="odo-arcadas" style="display:flex;gap:6px;max-width:330px;margin-top:8px"></div>
        ${secImg("perm")}
        ${secImg("dec")}
        <h4 style="margin-top:18px"><span>Padrão para os profissionais</span></h4>
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          <div class="seg" id="cfg_visual">${[["padrao","Imagem 3D padrão"],["personalizada","Imagem da unidade"],["desenho","Desenho 2D"]].map(([k, t]) =>
            `<button data-visual="${k}" class="${visualUni === k ? "on" : ""}">${t}</button>`).join("")}</div>
          <span id="cfg_visual_msg" class="msg" style="margin:0"></span></div>
        <div class="nada" style="margin-top:6px">Vale para quem não escolheu nada. Cada profissional pode mudar só para si em Configurações → Aparência.</div>
      </div>`;
    $("cfg_corpo").querySelectorAll("[data-arq]").forEach(i => i.onchange = e => e.target.files[0] && analisarArquivo(e.target.files[0], i.dataset.arq));
    $("cfg_corpo").querySelectorAll("[data-padrao]").forEach(b => b.onclick = async () => {
      const perm = b.dataset.padrao === "perm";
      if (!await confirmar(`Remover a imagem da unidade dos dentes ${perm ? "permanentes" : "decíduos"}? O odontograma volta ao padrão escolhido abaixo.`)) return;
      const { error } = await sb.from("configuracoes_unidade").upsert(perm
        ? { unidade_id: unidade.id, odontograma_imagem: null, odontograma_cortes: null }
        : { unidade_id: unidade.id, odontograma_imagem_decidua: null, odontograma_cortes_decidua: null });
      if (error) return cfgMsg(b.dataset.padrao, "Erro: " + error.message);
      if (perm) spritePerm = null; else spriteDec = null;
      spritePronto = Promise.resolve(aplicarSprite()); abrirConfig();
    });
    $("cfg_visual").querySelectorAll("[data-visual]").forEach(b => b.onclick = async () => {
      const k = b.dataset.visual; if (k === visualUni) return;
      const { error } = await sb.from("configuracoes_unidade").upsert({ unidade_id: unidade.id, odontograma_padrao_visual: k });
      if (error){ $("cfg_visual_msg").className = "msg erro";
        $("cfg_visual_msg").textContent = /odontograma_padrao_visual/.test(error.message) ? "Rode o modulo25_odontograma_decidua.sql no Supabase." : "Erro: " + error.message; return; }
      visualUni = k; spritePronto = Promise.resolve(aplicarSprite()); abrirConfig();
    });
    // prévia do estilo: a tratar · tratado · insatisfatório · canal insatisfatório · ausente
    const exemplo = [[16, { estados: [], faces: { O: "Não tratado", M: "Não tratado" } }], [26, { estados: [], faces: { O: "Tratado" } }],
      [36, { estados: [], faces: { O: "Insatisfatório" } }], [46, { estados: [], faces: {}, raiz: { tipo: "Endodontia", tratado: false, insatisfatorio: true } }],
      [37, { estados: ["Extraído"], faces: {} }], [47, { estados: ["Ausente"], faces: {} }]];
    $("cfg_estilo_prev").innerHTML = exemplo.map(([n, r]) => `<div class="dente" style="flex:1"><span class="num">${n}</span>${htmlDente(n, r)}</div>`).join("");
    pintarPendentes();
    $("cfg_estilo").querySelectorAll("[data-estilo]").forEach(b => b.onclick = async () => {
      const k = b.dataset.estilo; if (k === estiloOdo) return;
      const { error } = await sb.from("configuracoes_unidade").upsert({ unidade_id: unidade.id, odontograma_estilo: k });
      if (error){ $("cfg_estilo_msg").className = "msg erro";
        $("cfg_estilo_msg").textContent = /odontograma_estilo/.test(error.message) ? "Rode o modulo14_estilo_odontograma.sql no Supabase." : "Erro: " + error.message; return; }
      estiloOdo = k; abrirConfig();
    });
  }
  const cfgMsg = (tipo, t, ok) => { const el = $("cfg_msg_" + tipo); el.className = "msg " + (ok ? "" : "erro"); el.textContent = t; };

  async function analisarArquivo(arq, tipo = "perm"){
    const perm = tipo === "perm", [oSup, oInf] = ORDENS[tipo], meio = oSup.length / 2, total = oSup.length + oInf.length;
    const previa = $("cfg_previa_" + tipo);
    cfgMsg(tipo, "Analisando a imagem...", true); previa.innerHTML = "";
    try {
      const orig = await carregarImagem(URL.createObjectURL(arq));
      // reduz para no máximo 2400 px de largura (fica leve para salvar e carregar)
      const k = Math.min(1, 2400 / orig.width), c = document.createElement("canvas");
      c.width = Math.round(orig.width * k); c.height = Math.round(orig.height * k);
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(orig, 0, 0, c.width, c.height);
      previaURL = c.toDataURL("image/webp", .9);
      if (!previaURL.startsWith("data:image/webp")) previaURL = c.toDataURL("image/jpeg", .9);
      previaSprite = await prepararSprite(previaURL, null, tipo);
    } catch(e){ previaSprite = null; return cfgMsg(tipo, e.message || "Não consegui ler essa imagem."); }

    // prévia: os dentes recortados, já com um exemplo de cor em 2 dentes
    const [dA, dB] = perm ? [16, 11] : [54, 51];
    const exemplo = { [dA]: { estados: [], faces: { O: "Cárie" } }, [dB]: { estados: [], faces: { V: "Restaurada" } } };
    const salvo = sprite; sprite = previaSprite;
    const linha = ordem => `<div class="odo-linha" style="grid-template-columns:1fr 1fr">
      <div class="odo-metade" style="border-right:1px dashed #b9bec7;justify-content:flex-end">${ordem.slice(0, meio).map(n => celula(n)).join("")}</div>
      <div class="odo-metade">${ordem.slice(meio).map(n => celula(n)).join("")}</div></div>`;
    const celula = n => `<div class="dente"><span class="num" style="order:${superior(n) ? 2 : 0}">${n}</span>${htmlDente(n, exemplo[n])}</div>`;
    previa.innerHTML = `<h4 style="margin:16px 0 6px;font-size:12px;color:var(--azul)">PRÉVIA — confira se cada dente ficou no número certo</h4>
      <div class="odo-arcadas">${linha(oSup)}<div class="odo-sep" style="margin-left:0"></div>${linha(oInf)}</div>
      <div class="nada">No exemplo, o dente ${dA} aparece com cárie na oclusal e o ${dB} com restauração na vestibular.</div>
      <div class="acoes"><button class="sec" onclick="abrirConfig()">Cancelar</button><button id="cfg_salvar_${tipo}">Usar esta imagem</button></div>`;
    pintarPendentes(); sprite = salvo;
    cfgMsg(tipo, `Imagem analisada: encontrei os ${total} dentes.`, true);
    const btn = $("cfg_salvar_" + tipo);
    btn.onclick = async () => {
      btn.disabled = true;
      const { error } = await sb.from("configuracoes_unidade").upsert(perm
        ? { unidade_id: unidade.id, odontograma_imagem: previaURL, odontograma_cortes: previaSprite.cortes }
        : { unidade_id: unidade.id, odontograma_imagem_decidua: previaURL, odontograma_cortes_decidua: previaSprite.cortes });
      if (error){ btn.disabled = false;
        return cfgMsg(tipo, /decidua/.test(error.message) ? "Rode o modulo25_odontograma_decidua.sql no Supabase." : "Erro ao salvar: " + error.message); }
      if (perm) spritePerm = previaSprite; else spriteDec = previaSprite;
      spritePronto = Promise.resolve(aplicarSprite());
      alert(`Pronto! O odontograma agora usa a sua imagem dos dentes ${perm ? "permanentes" : "decíduos"}.`); abrirConfig();
    };
  }

  // ================= FINANCEIRO · ETAPA 1: CATÁLOGO E TABELAS DE PREÇO =================
  let catalogo = null;          // procedimentos da unidade (null = usa a lista padrão do app)
  let fin = null;               // estado da tela de Configurações → procedimentos e preços
  const GRUPOS_PROC = ["Diagnóstico e prevenção","Dentística","Endodontia","Periodontia","Cirurgia","Prótese","Radiologia","Urgência","Outros"];
  const ONDE = [["face","Dente e faces"],["dente","Dente inteiro"],["geral","Boca, sextante ou arcada"]];
  const ondeDe = p => p.por_face ? "face" : p.por_dente ? "dente" : "geral";
  const grupoPadrao = n => /Radiografia/.test(n) ? "Radiologia"
    : /Exame|Profilaxia|flúor|Orientação|Escovação|Selante/i.test(n) ? "Diagnóstico e prevenção"
    : /Restauração|Ajuste/.test(n) ? "Dentística" : /endodôntico|Pulpotomia/.test(n) ? "Endodontia"
    : /Raspagem/.test(n) ? "Periodontia" : /Exodontia|resto radicular/.test(n) ? "Cirurgia"
    : /Coroa|prótese/i.test(n) ? "Prótese" : /Drenagem/.test(n) ? "Urgência" : "Outros";
  const ordemGrupo = g => { const i = GRUPOS_PROC.indexOf(g); return i < 0 ? 99 : i; };
  const ordenarProcs = l => l.sort((a, b) => ordemGrupo(a.grupo) - ordemGrupo(b.grupo) || (a.ordem - b.ordem) || a.nome.localeCompare(b.nome));
  const fmtValor = v => v == null || v === "" ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // preço digitado começa nos centavos: 1 → 0,01 · 150 → 1,50 · 15000 → 150,00 (campos com class="preco";
  // data-tipo aponta o select R$/% — em % a máscara não age). Roda antes dos outros "input" (captura).
  document.addEventListener("input", e => {
    const el = e.target; if (!el.classList?.contains("preco")) return;
    if (el.dataset.tipo && $(el.dataset.tipo)?.value === "%") return;
    const d = el.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11);
    el.value = d ? fmtValor(+d / 100) : "";
  }, true);
  // aceita "150", "150,5", "1.200,00" → número; vazio → null; inválido → NaN
  const lerValor = t => { t = String(t ?? "").trim().replace(/R\$|\s/g, ""); if (!t) return null;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", "."); const n = Number(t);
    return isNaN(n) || n < 0 ? NaN : Math.round(n * 100) / 100; };

  // lista usada no odontograma: [nome, precisa de dente?, precisa de face?]
  function listaProcedimentos(){
    return catalogo?.length ? catalogo.filter(p => p.ativo).map(p => [p.nome, p.por_dente, p.por_face]) : PROCEDIMENTOS;
  }
  async function carregarCatalogo(){
    const { data, error } = await sb.from("procedimentos_catalogo").select("*").eq("unidade_id", unidade.id);
    catalogo = error ? null : ordenarProcs(data);   // se o SQL ainda não foi rodado, continua com a lista padrão
    return catalogo;
  }

  // lê catálogo e tabelas; na 1ª vez cria o catálogo padrão e as tabelas Particular, Odontoprev e Amil Dental.
  // Devolve null se deu certo, ou o erro.
  async function carregarDadosFin(){
    const [cat, tab] = await Promise.all([
      sb.from("procedimentos_catalogo").select("*").eq("unidade_id", unidade.id),
      sb.from("tabelas_preco").select("*").eq("unidade_id", unidade.id).order("criado_em")
    ]);
    if (cat.error || tab.error) return cat.error || tab.error;
    let procs = cat.data, tabelas = tab.data;
    if (!procs.length){
      const r = await sb.from("procedimentos_catalogo").insert(PROCEDIMENTOS.map((p, i) => ({ unidade_id: unidade.id, nome: p[0],
        grupo: grupoPadrao(p[0]), por_dente: p[1], por_face: p[2], ordem: i }))).select();
      if (r.error) return r.error;
      procs = r.data;
    }
    if (!tabelas.length){
      const r = await sb.from("tabelas_preco").insert([["Particular","Particular"],["Odontoprev","Convênio"],["Amil Dental","Convênio"]]
        .map(([nome, tipo]) => ({ unidade_id: unidade.id, nome, tipo }))).select();
      if (r.error) return r.error;
      tabelas = r.data;
    }
    catalogo = ordenarProcs(procs);
    const ativas = tabelas.filter(t => t.ativo).sort((a, b) => (a.tipo === "Particular" ? 0 : 1) - (b.tipo === "Particular" ? 0 : 1));
    const aba = fin?.aba;
    fin = { todas: tabelas, tabelas: ativas, aba: aba === "sus" || ativas.some(t => t.id === aba) ? aba : "proc" };
    return null;
  }
  function mostrarErroFin(e){
    $("cfg_fin").innerHTML = `<div class="bloco"><h4><span>Procedimentos e preços</span></h4>
      <div class="nada">Para usar esta parte, rode o <b>modulo13_financeiro.sql</b> no SQL Editor do Supabase. <small>(${esc(e.message)})</small></div></div>`;
  }
  async function montarConfigFinanceiro(){
    if (!$("cfg_fin")) return;
    const e = await carregarDadosFin();
    carregarFinancas();
    e ? mostrarErroFin(e) : desenharConfigFin();
  }

  // há linhas editadas e não salvas?
  const sairSemSalvar = async () => !$("fin_corpo")?.querySelector("tr.mod") || await confirmar("Há alterações não salvas nesta tabela. Sair sem salvar?");

  function desenharConfigFin(){
    const abas = [["proc", "Procedimentos"], ...fin.tabelas.map(t => [t.id, t.nome])];
    $("cfg_fin").innerHTML = `
      <div class="bloco"><h4><span>Procedimentos e preços</span></h4>
        <div class="odo-topo" style="margin-top:10px"><div class="seg" id="fin_abas">${abas.map(([k, t]) => `<button data-fa="${k}" class="${fin.aba === k ? "on" : ""}">${esc(t)}</button>`).join("")}</div>
          <button class="sec mini" id="fin_novoconv">+ Convênio</button></div>
        <div id="fin_corpo"></div></div>`;
    $("fin_abas").querySelectorAll("[data-fa]").forEach(b => b.onclick = async () => {
      if (b.dataset.fa === fin.aba || !await sairSemSalvar()) return; fin.aba = b.dataset.fa; desenharConfigFin(); });
    $("fin_novoconv").onclick = novoConvenio;
    if (fin.aba === "sus") fin.aba = "proc";
    fin.aba === "proc" ? desenharCatalogo() : desenharPrecos();
  }

  // ---- aba "SUS": sem valores; só os códigos SIGTAP ----
  function desenharSUS(){
    const corpo = $("fin_corpo"), procs = catalogo.filter(p => p.ativo);
    let grupo = null;
    corpo.innerHTML = `
      <div class="nada" style="margin-top:10px">No SUS não há cobrança: o procedimento lançado como SUS entra no orçamento como <b>R$ 0,00</b> e vai para a produção.
        Aqui você preenche o <b>código SIGTAP</b> de cada procedimento. · <b>${procs.filter(p => p.codigo_sigtap).length} de ${procs.length}</b> com código.</div>
      <div class="cfg-scroll"><table class="tab-cfg"><thead><tr><th>Procedimento</th><th>Código SIGTAP</th></tr></thead>
        <tbody>${procs.map(p => { let s = "";
          if ((p.grupo || "Outros") !== grupo){ grupo = p.grupo || "Outros"; s += `<tr class="grupo"><td colspan="2">${esc(grupo)}</td></tr>`; }
          return s + `<tr data-id="${p.id}"><td>${esc(p.nome)}</td>
            <td><input data-k="codigo_sigtap" value="${esc(p.codigo_sigtap || "")}" placeholder="00.00.00.000-0" style="width:180px"></td></tr>`; }).join("")}</tbody></table></div>
      <div class="fin-barra"><span class="grow"></span><span id="sus_msg" class="msg" style="margin:0"></span><button id="sus_salvar">Salvar códigos</button></div>`;
    corpo.querySelector("tbody").addEventListener("input", e => e.target.closest("tr[data-id]")?.classList.add("mod"));
    $("sus_salvar").onclick = async () => {
      const msg = (t, ok) => { $("sus_msg").className = "msg " + (ok ? "ok" : "erro"); $("sus_msg").textContent = t; };
      const linhas = [...corpo.querySelectorAll("tr.mod[data-id]")].map(tr => {
        const p = catalogo.find(x => x.id === tr.dataset.id);
        return { ...p, codigo_sigtap: tr.querySelector('[data-k="codigo_sigtap"]').value.trim() || null }; });
      if (!linhas.length) return msg("Nada para salvar.", true);
      $("sus_salvar").disabled = true;
      const { error } = await sb.from("procedimentos_catalogo").upsert(linhas);
      $("sus_salvar").disabled = false;
      if (error) return msg("Erro: " + error.message);
      await montarConfigFinanceiro(); msg("Códigos salvos.", true);
    };
  }

  async function novoConvenio(){
    if (!await sairSemSalvar()) return;
    const nome = (prompt("Nome do convênio (ex.: SulAmérica Odonto):", "") || "").trim();
    if (!nome) return;
    const existe = fin.todas.find(t => t.nome.toLowerCase() === nome.toLowerCase());
    if (existe?.ativo) return alert(`Já existe a tabela "${existe.nome}".`);
    let id;
    if (existe){   // estava desativado: reativa com os preços antigos
      const { error } = await sb.from("tabelas_preco").update({ ativo: true }).eq("id", existe.id);
      if (error) return alert("Erro: " + error.message);
      id = existe.id;
    } else {
      const { data, error } = await sb.from("tabelas_preco").insert({ unidade_id: unidade.id, nome, tipo: "Convênio" }).select().single();
      if (error) return alert("Erro: " + error.message);
      id = data.id;
    }
    fin.aba = id; montarConfigFinanceiro();
  }

  // ---- aba "Procedimentos": nome, grupo, onde se aplica, códigos, ativo ----
  function desenharCatalogo(){
    const corpo = $("fin_corpo");
    let grupo = null;
    const sel = (k, opcoes, atual) => `<select data-k="${k}">${opcoes.map(([v, t]) => `<option value="${esc(v)}" ${v === atual ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    const linha = p => {
      let s = "";
      const g = p.grupo || "Outros";
      if (p.id && g !== grupo){ grupo = g; s += `<tr class="grupo"><td colspan="5">${esc(g)}</td></tr>`; }
      return s + `<tr data-id="${p.id || ""}" class="${p.id ? "" : "mod"} ${p.ativo === false ? "inativo" : ""}">
        <td style="min-width:220px"><input data-k="nome" value="${esc(p.nome || "")}" placeholder="Nome do procedimento"></td>
        <td>${sel("grupo", GRUPOS_PROC.map(x => [x, x]), g)}</td>
        <td>${sel("onde", ONDE, ondeDe(p))}</td>
        <td><input data-k="codigo_tuss" value="${esc(p.codigo_tuss || "")}" placeholder="—" style="width:110px"></td>
        <td class="c"><input type="checkbox" data-k="ativo" ${p.ativo === false ? "" : "checked"}></td></tr>`;
    };
    corpo.innerHTML = `
      <div class="nada nada-cat" style="margin-top:8px">Esta lista aparece no odontograma. Para tirar um procedimento, desmarque <b>Ativo</b> (não apagamos, para não perder o histórico).
        “Onde” define se pede dente e faces, só o dente, ou se é por sextante / arcada / boca toda.</div>
      <div class="cfg-scroll"><table class="tab-cfg tab-cat"><thead><tr><th>Procedimento</th><th>Grupo</th><th>Onde</th><th>Código TUSS</th><th class="c">Ativo</th></tr></thead>
        <tbody>${catalogo.map(linha).join("")}</tbody></table></div>
      <div class="fin-barra"><button class="sec mini" id="cat_novo">+ Novo procedimento</button><span class="grow"></span>
        <span id="cat_msg" class="msg" style="margin:0"></span><button id="cat_salvar">Salvar procedimentos</button></div>`;
    const tbody = corpo.querySelector("tbody");
    const marcar = e => { const tr = e.target.closest("tr"); if (tr && !tr.classList.contains("grupo")) tr.classList.add("mod"); };
    tbody.addEventListener("input", marcar); tbody.addEventListener("change", marcar);
    $("cat_novo").onclick = () => {
      if (!tbody.querySelector("tr.titulo-novo")) tbody.insertAdjacentHTML("beforeend", `<tr class="grupo titulo-novo"><td colspan="5">Novos</td></tr>`);
      tbody.insertAdjacentHTML("beforeend", linha({ grupo: "Outros", por_dente: true, por_face: false, ativo: true }));
      tbody.lastElementChild.querySelector('[data-k="nome"]').focus();
    };
    $("cat_salvar").onclick = salvarCatalogo;
  }

  async function salvarCatalogo(){
    const corpo = $("fin_corpo"), msg = (t, ok) => { $("cat_msg").className = "msg " + (ok ? "ok" : "erro"); $("cat_msg").textContent = t; };
    const val = (tr, k) => tr.querySelector(`[data-k="${k}"]`);
    const trs = [...corpo.querySelectorAll("tbody tr[data-id]")];
    const nomes = trs.map(tr => val(tr, "nome").value.trim().toLowerCase()).filter(Boolean);
    const repetido = nomes.find((n, i) => nomes.indexOf(n) !== i);
    if (repetido) return msg(`Há dois procedimentos com o nome "${repetido}".`);
    const atualizar = [], inserir = [];
    for (const tr of trs.filter(t => t.classList.contains("mod"))){
      const nome = val(tr, "nome").value.trim();
      if (!nome){ if (!tr.dataset.id) continue; val(tr, "nome").focus(); return msg("Um procedimento ficou sem nome."); }
      const onde = val(tr, "onde").value;
      const r = { unidade_id: unidade.id, nome, grupo: val(tr, "grupo").value, por_dente: onde !== "geral", por_face: onde === "face",
        codigo_tuss: val(tr, "codigo_tuss").value.trim() || null,
        ativo: val(tr, "ativo").checked };
      if (tr.dataset.id) atualizar.push({ id: tr.dataset.id, ...r }); else inserir.push({ ...r, ordem: 1000 + inserir.length });
    }
    if (!atualizar.length && !inserir.length) return msg("Nada para salvar.", true);
    $("cat_salvar").disabled = true;
    const rs = await Promise.all([
      atualizar.length ? sb.from("procedimentos_catalogo").upsert(atualizar) : { error: null },
      inserir.length ? sb.from("procedimentos_catalogo").insert(inserir) : { error: null }]);
    $("cat_salvar").disabled = false;
    const e = rs.find(r => r.error)?.error;
    if (e) return msg(/duplicate|unique/i.test(e.message) ? "Já existe um procedimento com esse nome." : "Erro: " + e.message);
    await montarConfigFinanceiro();
    $("cat_msg") && msg("Procedimentos salvos.", true);
  }

  // ---- aba de uma tabela de preço (Particular ou convênio) ----
  async function desenharPrecos(){
    const t = fin.tabelas.find(x => x.id === fin.aba), conv = t.tipo === "Convênio", corpo = $("fin_corpo");
    corpo.innerHTML = '<div class="nada" style="margin-top:8px">Carregando preços...</div>';
    const { data, error } = await sb.from("precos").select("procedimento_id, valor, coberto, exige_autorizacao").eq("tabela_id", t.id);
    if (fin.aba !== t.id) return;
    if (error){ corpo.innerHTML = `<div class="nada">Erro: ${esc(error.message)}</div>`; return; }
    const pr = new Map(data.map(p => [p.procedimento_id, p]));
    const procs = catalogo.filter(p => p.ativo);
    const comPreco = procs.filter(p => pr.has(p.id)).length;
    let grupo = null;
    const linha = p => {
      const x = pr.get(p.id), coberto = x ? x.coberto : true, cols = conv ? 4 : 2;
      let s = "";
      if ((p.grupo || "Outros") !== grupo){ grupo = p.grupo || "Outros"; s += `<tr class="grupo"><td colspan="${cols}">${esc(grupo)}</td></tr>`; }
      const codigo = conv ? p.codigo_tuss : null;
      return s + `<tr data-p="${p.id}">
        <td>${esc(p.nome)}${codigo ? `<small>TUSS ${esc(codigo)}</small>` : ""}</td>
        ${conv ? `<td class="c"><input type="checkbox" data-k="coberto" ${coberto ? "checked" : ""}></td>` : ""}
        <td><input class="valor preco" data-k="valor" inputmode="numeric" placeholder="${conv && !coberto ? "paga Particular" : "0,00"}"
          value="${x && (!conv || coberto) ? fmtValor(x.valor) : ""}" ${conv && !coberto ? "disabled" : ""}></td>
        ${conv ? `<td class="c"><input type="checkbox" data-k="exige_autorizacao" ${x?.exige_autorizacao ? "checked" : ""}></td>` : ""}</tr>`;
    };
    corpo.innerHTML = `
      ${conv ? `<div class="fin-barra">
          <div style="width:220px"><label style="margin-top:0">Nome do convênio</label><input id="cv_nome" value="${esc(t.nome)}"></div>
          <div style="width:160px"><label style="margin-top:0">Registro ANS</label><input id="cv_ans" value="${esc(t.registro_ans || "")}" placeholder="Opcional"></div>
          <div style="align-self:flex-end;display:flex;gap:6px"><button class="sec mini" id="cv_salvar">Salvar nome</button>
            <button class="sec mini" id="cv_desativar">Desativar convênio</button></div></div>` : ""}
      <div class="nada" style="margin-top:10px">${conv
        ? `<b>Valor</b> = quanto o ${esc(t.nome)} paga a você por esse procedimento. Desmarque <b>Coberto</b> quando o convênio não cobre: aí o paciente paga o preço da tabela Particular.`
        : "Preço que o paciente particular paga. Deixe em branco o que você ainda não definiu."}
        · <b>${comPreco} de ${procs.length}</b> procedimentos com preço.</div>
      <div class="cfg-scroll"><table class="tab-cfg tab-prc ${conv ? "conv" : "part"}"><thead><tr><th>Procedimento</th>${conv ? '<th class="c">Coberto</th>' : ""}<th>Valor (R$)</th>${conv ? '<th class="c">Precisa de autorização</th>' : ""}</tr></thead>
        <tbody>${procs.map(linha).join("")}</tbody></table></div>
      <div class="fin-barra"><span class="grow"></span><span id="pr_msg" class="msg" style="margin:0"></span><button id="pr_salvar">Salvar preços</button></div>`;
    const tbody = corpo.querySelector("tbody");
    const marcar = e => { const tr = e.target.closest("tr[data-p]"); if (!tr) return; tr.classList.add("mod");
      if (e.target.dataset.k === "coberto"){ const v = tr.querySelector('[data-k="valor"]'); v.disabled = !e.target.checked;
        v.placeholder = e.target.checked ? "0,00" : "paga Particular"; if (!e.target.checked) v.value = ""; } };
    tbody.addEventListener("input", marcar); tbody.addEventListener("change", marcar);
    tbody.addEventListener("focusout", e => { if (e.target.dataset.k === "valor"){ const n = lerValor(e.target.value); if (n != null && !isNaN(n)) e.target.value = fmtValor(n); } });
    $("pr_salvar").onclick = () => salvarPrecos(t, conv, pr);
    if (conv){
      $("cv_salvar").onclick = async () => {
        const nome = $("cv_nome").value.trim(); if (!nome) return alert("Escreva o nome do convênio.");
        const { error } = await sb.from("tabelas_preco").update({ nome, registro_ans: $("cv_ans").value.trim() || null }).eq("id", t.id);
        if (error) return alert(/duplicate|unique/i.test(error.message) ? "Já existe uma tabela com esse nome." : "Erro: " + error.message);
        montarConfigFinanceiro(); };
      $("cv_desativar").onclick = async () => {
        if (!await confirmar(`Desativar o convênio ${t.nome}?\nOs preços ficam guardados. Para voltar, use "+ Convênio" com o mesmo nome.`)) return;
        const { error } = await sb.from("tabelas_preco").update({ ativo: false }).eq("id", t.id);
        if (error) return alert("Erro: " + error.message);
        fin.aba = "proc"; montarConfigFinanceiro(); };
    }
  }

  async function salvarPrecos(t, conv, antes){
    const msg = (x, ok) => { $("pr_msg").className = "msg " + (ok ? "ok" : "erro"); $("pr_msg").textContent = x; };
    const salvar = [], apagar = [];
    for (const tr of $("fin_corpo").querySelectorAll("tr.mod[data-p]")){
      const id = tr.dataset.p, campo = k => tr.querySelector(`[data-k="${k}"]`);
      const coberto = conv ? campo("coberto").checked : true, valor = lerValor(campo("valor").value);
      if (Number.isNaN(valor)){ campo("valor").focus(); return msg("Confira o valor marcado: use só números, ex.: 150,00"); }
      if (valor === null && coberto){ if (antes.has(id)) apagar.push(id); continue; }   // em branco = sem preço
      salvar.push({ unidade_id: unidade.id, tabela_id: t.id, procedimento_id: id, valor: coberto ? valor : 0, coberto,
        exige_autorizacao: conv ? campo("exige_autorizacao").checked : false, atualizado_em: new Date().toISOString() });
    }
    if (!salvar.length && !apagar.length) return msg("Nada para salvar.", true);
    $("pr_salvar").disabled = true;
    const rs = await Promise.all([
      salvar.length ? sb.from("precos").upsert(salvar, { onConflict: "tabela_id,procedimento_id" }) : { error: null },
      apagar.length ? sb.from("precos").delete().eq("tabela_id", t.id).in("procedimento_id", apagar) : { error: null }]);
    $("pr_salvar").disabled = false;
    const e = rs.find(r => r.error)?.error;
    if (e) return msg("Erro: " + e.message);
    carregarFinancas();
    await desenharPrecos();
    msg("Preços salvos.", true);
  }

  // ================= FINANCEIRO · ETAPA 3: "QUEM PAGA" E VALORES NO PLANO =================
  let financas = null;                          // { ok, tabelas, ativas, particular, precos: Map("tabela|procedimento" → preço) }
  let financasPronto = Promise.resolve(null);
  let colCid = null, colOrc = null, cidOdo = null, saudeOdo = null;   // auxiliares de leitura
  let etapaOk = false;   // a coluna "etapa" do plano existe (modulo17)?
  const etapaDe = p => p.etapa || etapaSugerida(p.procedimento);
  const finOk = () => !!financas?.ok;
  const fmtR = v => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // lê as tabelas e os preços da unidade (uma vez ao entrar e depois de salvar em Configurações)
  async function carregarFinancas(){
    const [tab, pre, col] = await Promise.all([
      sb.from("tabelas_preco").select("id, nome, tipo, ativo").eq("unidade_id", unidade.id),
      sb.from("precos").select("tabela_id, procedimento_id, valor, coberto").eq("unidade_id", unidade.id),
      sb.from("procedimentos_odonto").select("pagador").limit(1),    // confere se o modulo13b já foi rodado
      sb.from("cidadaos").select("pagamento").limit(1),              // confere se o modulo13c já foi rodado
      sb.from("orcamentos").select("id").limit(1)                    // confere se o modulo15 já foi rodado
    ]).then(r => { colCid = r[3]; colOrc = r[4]; return r.slice(0, 3); });
    if (tab.error || pre.error || col.error || !tab.data.length){
      financas = { ok: false, motivo: tab.error || pre.error ? "falta rodar o modulo13_financeiro.sql no Supabase"
        : col.error ? "falta rodar o modulo13b_plano_valores.sql no Supabase" : "abra Configurações uma vez para criar as tabelas de preço" };
      return financas; }
    const ativas = tab.data.filter(t => t.ativo).sort((a, b) => (a.tipo === "Particular" ? 0 : 1) - (b.tipo === "Particular" ? 0 : 1));
    financas = { ok: true, tabelas: tab.data, ativas, particular: tab.data.find(t => t.tipo === "Particular"),
      precos: new Map(pre.data.map(p => [p.tabela_id + "|" + p.procedimento_id, p])), convPaciente: !colCid?.error, orcOk: !colOrc?.error };
    return financas;
  }
  // "SUS" ficou só para itens antigos: aparece como "Sem cobrança" e não é mais oferecido
  const opcoesPagador = () => financas.ativas.map(t => [t.id, t.nome]);
  const nomePagador = k => k === "SUS" ? "Sem cobrança" : financas.tabelas.find(t => t.id === k)?.nome || "—";
  const pagadorValido = k => !!k && (k === "SUS" || financas?.ativas?.some(t => t.id === k));
  const chavePagador = p => p.pagador === "SUS" ? "SUS" : p.tabela_id || "";

  // pagador do plano → [chave, de onde veio]. Ordem: o que o plano já usa · cadastro do paciente · último usado · padrão
  function pagadorPadrao(st){
    const conta = {};
    st.procs.filter(p => p.status === "Planejado" && pagadorValido(chavePagador(p))).forEach(p => conta[chavePagador(p)] = (conta[chavePagador(p)] || 0) + 1);
    const maisUsado = Object.entries(conta).sort((a, b) => b[1] - a[1])[0];
    if (maisUsado) return [maisUsado[0], "conforme o plano"];
    const c = st.cidadao, part = financas.particular;
    if (c?.pagamento === "Convênio" && pagadorValido(c.convenio_id)) return [c.convenio_id, "conforme o cadastro"];
    if (c?.pagamento === "Particular" && part?.ativo) return [part.id, "conforme o cadastro"];
    const ult = [...st.procs].reverse().find(p => p.pagador);
    if (ult && pagadorValido(chavePagador(ult))) return [chavePagador(ult), "último usado"];
    return [part?.ativo ? part.id : (financas.ativas[0]?.id || "SUS"), "padrão"];
  }
  // "Plano pelo Odontoprev (conforme o cadastro) · trocar"
  function htmlLinhaPagador(st, ed){
    if (!finOk()) return ed && financas?.motivo ? `<div class="plano-pag" style="color:#9a5b00">⚠ Valores desligados: ${esc(financas.motivo)}. Depois, saia e entre de novo no sistema.</div>` : "";
    const c = st.cidadao, vencida = c?.pagamento === "Convênio" && c.convenio_id === st.pagador && c.convenio_validade && c.convenio_validade < hojeISO();
    return `<div class="plano-pag">Plano pelo <b>${esc(nomePagador(st.pagador))}</b>${st.origemPagador ? `<small>(${esc(st.origemPagador)})</small>` : ""}
      ${vencida ? `<b style="color:#b3261e">· carteirinha vencida em ${dataBR(c.convenio_validade)}</b>` : ""}
      ${ed ? `<select id="plano_todos" class="sel-pag"><option value="">trocar…</option>${opcoesPagador().filter(([k]) => k !== st.pagador)
        .map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join("")}</select>` : ""}</div>`;
  }
  // campos de atendimento/convênio no cadastro do cidadão
  function htmlFormPagamento(){
    if (!finOk() || !financas.convPaciente) return "";
    const convs = financas.ativas.filter(t => t.tipo === "Convênio");
    return `<h3>Atendimento e convênio</h3>
      <div class="grade">
        <div><label>Como é atendido</label><select name="pagamento" id="fp_pag" onchange="mostrarCamposConvenio()">
          <option value="">Não definido</option><option>Particular</option><option>Convênio</option></select></div>
        <div class="fp-conv"><label class="obrig">Convênio</label><select name="convenio_id"><option value=""></option>
          ${convs.map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join("")}</select></div>
        <div class="fp-conv"><label>Nº da carteirinha</label><input name="convenio_carteirinha"></div>
        <div class="fp-conv"><label>Validade da carteirinha</label><input name="convenio_validade" type="date"></div>
      </div>`;
  }
  function mostrarCamposConvenio(){
    const conv = $("fp_pag")?.value === "Convênio";
    document.querySelectorAll("#formPagamento .fp-conv").forEach(d => d.classList.toggle("oculto", !conv));
  }
  // selo na folha de rosto: "Odontoprev · cart. 123 · válida até 10/12/2027"
  function htmlPagamentoPaciente(c){
    if (!c.pagamento || c.pagamento === "SUS") return "";
    if (c.pagamento !== "Convênio") return `<span style="margin-top:6px"><span class="pag-chip">${esc(c.pagamento)}</span></span>`;
    const t = financas?.tabelas?.find(x => x.id === c.convenio_id), venc = c.convenio_validade && c.convenio_validade < hojeISO();
    return `<span style="margin-top:6px"><span class="pag-chip">${esc(t?.nome || "Convênio")}</span>${c.convenio_carteirinha ? "cart. " + esc(c.convenio_carteirinha) : ""}${c.convenio_validade
      ? (venc ? ` <b style="color:#b3261e">· carteirinha vencida em ${dataBR(c.convenio_validade)}</b>` : " · válida até " + dataBR(c.convenio_validade)) : ""}</span>`;
  }

  // quanto custa um procedimento para um pagador
  function calcularPreco(nomeProc, k, qtd = 1){
    const r = { pagador: k === "SUS" ? "SUS" : nomePagador(k), tabela_id: k === "SUS" ? null : k, quantidade: qtd, valor_paciente: 0, valor_convenio: 0, coberto: null };
    if (k === "SUS") return r;
    const proc = catalogo?.find(p => p.nome === nomeProc), t = financas.tabelas.find(x => x.id === k);
    const preco = id => proc ? financas.precos.get(id + "|" + proc.id) : null;
    const part = financas.particular ? preco(financas.particular.id) : null;
    const particular = part ? Math.round(part.valor * qtd * 100) / 100 : null;   // null = sem preço cadastrado
    if (!t || t.tipo === "Particular"){ r.valor_paciente = particular; return r; }
    const c = preco(t.id);
    if (c?.coberto){ r.coberto = true; r.valor_convenio = Math.round(c.valor * qtd * 100) / 100; }
    else { r.coberto = false; r.valor_paciente = particular; }   // convênio não cobre → paciente paga o Particular
    return r;
  }
  const camposPagador = (nomeProc, k, qtd = 1) => finOk() && k ? calcularPreco(nomeProc, k, qtd) : {};
  const somarPrecos = l => l.reduce((a, x) => ({ ...x, valor_paciente: a.valor_paciente == null || x.valor_paciente == null ? null : a.valor_paciente + x.valor_paciente,
    valor_convenio: a.valor_convenio + (x.valor_convenio || 0), coberto: a.coberto || x.coberto }), { valor_paciente: 0, valor_convenio: 0, coberto: false });

  // texto do preço (usado nas janelas, enquanto escolhe)
  function textoPreco(r){
    if (r.pagador === "SUS") return "<b>Sem cobrança</b>";
    if (r.coberto) return `<b style="color:var(--verde)">Coberto pelo ${esc(r.pagador)}</b> · paciente não paga${r.valor_convenio ? " · convênio paga " + fmtR(r.valor_convenio) : ""}`;
    const pre = r.coberto === false ? `<b style="color:#9a5b00">${esc(r.pagador)} não cobre</b> · ` : "";
    return r.valor_paciente == null ? pre + `<b style="color:#b3261e">Sem preço Particular</b> · cadastre em Configurações`
      : pre + `Paciente paga <b style="color:var(--verde)">${fmtR(r.valor_paciente)}</b>`;
  }
  // valor ao lado de cada item do plano
  function htmlPreco(p){
    if (!p.pagador) return `<span class="preco-proc sem" title="Escolha quem paga">—</span>`;
    if (p.pagador === "SUS") return `<span class="preco-proc" style="color:var(--suave)">R$ 0,00</span>`;
    if (p.coberto) return `<span class="preco-proc" title="Convênio paga ${fmtR(p.valor_convenio)}">coberto</span>`;
    if (p.valor_paciente == null) return `<span class="preco-proc sem" title="Cadastre o preço em Configurações → Particular">sem preço</span>`;
    return `<span class="preco-proc" ${p.coberto === false ? `title="${esc(p.pagador)} não cobre: paciente paga o Particular"` : ""}>${p.coberto === false ? "não coberto · " : ""}${fmtR(p.valor_paciente)}</span>`;
  }
  // totais do plano: quanto o paciente paga, o que cada convênio cobre, itens SUS e pendências
  function htmlTotaisPlano(pend){
    if (!finOk() || !pend.length) return "";
    let paciente = 0, sus = 0, semPreco = 0, semPagador = 0;
    const conv = {};
    pend.forEach(p => {
      if (!p.pagador) return semPagador++;
      if (p.pagador === "SUS") return sus++;
      if (p.coberto){ const c = conv[p.pagador] || (conv[p.pagador] = { n: 0, v: 0 }); c.n++; c.v += Number(p.valor_convenio || 0); return; }
      if (p.valor_paciente == null) semPreco++; else paciente += Number(p.valor_paciente);
    });
    return `<div class="totais-plano">
      <div class="principal">Paciente paga<b>${fmtR(paciente)}</b></div>
      ${Object.entries(conv).map(([n, c]) => `<div>${esc(n)} cobre<b>${c.n} proc.</b>${c.v ? "repasse " + fmtR(c.v) : ""}</div>`).join("")}
      ${sus ? `<div>Sem cobrança<b>${sus} proc.</b></div>` : ""}
      ${semPreco ? `<div class="aviso">Sem preço<b>${semPreco} proc.</b>cadastre em Configurações</div>` : ""}
      ${semPagador ? `<div class="aviso">Sem pagador<b>${semPagador} proc.</b>use “trocar” acima</div>` : ""}
    </div>`;
  }

  // ================= ORÇAMENTO =================
  const ORC_PADRAO = { validade: 30, avistaDesc: 0, cartaoMax: 6, boletoMax: 36, boletoTaxa: 8 };
  const ETAPAS = ["Urgência", "Adequação do meio", "Tratamento", "Reabilitação", "Manutenção"];
  const COR_ETAPA = ["#C2665B", "#C49A48", "#2E5E66", "#5A7FA8", "#8B7BB0"];
  const nomeEtapa = e => ETAPAS[e - 1] || e + "ª etapa";
  const r2 = v => Math.round(v * 100) / 100;
  const nOrc = n => "Nº " + String(n || 0).padStart(4, "0");
  // ordem sugerida: Urgência (dor/infecção) → Adequação do meio (exame, extrações, raspagem, provisórias)
  //   → Tratamento (restaurações, canal) → Reabilitação (prótese) → Manutenção (marcada pelo dentista)
  function etapaSugerida(nome){
    const g = catalogo?.find(p => p.nome === nome)?.grupo || grupoPadrao(nome);
    if (g === "Urgência" || /Drenagem/i.test(nome)) return 1;
    if (["Cirurgia","Periodontia","Radiologia","Diagnóstico e prevenção"].includes(g) || /provisória|ionômero|Exame|avaliação/i.test(nome)) return 2;
    return g === "Prótese" ? 4 : 3;
  }
  // parcelas mostradas para o boleto (ex.: 12x · 24x · 36x)
  const opcoesBoleto = max => [...new Set([6, 12, 24, 36].filter(n => n < max).slice(-3).concat(max))].filter(n => n >= 2);

  // calcula tudo a partir dos itens e campos
  function calcOrcamento(itens, f){
    const inc = itens.filter(i => i.incluir);
    const subtotal = r2(inc.reduce((a, i) => a + Number(i.valor || 0), 0));
    const desconto = r2(Math.min(subtotal, f.descTipo === "%" ? subtotal * (f.desc || 0) / 100 : (f.desc || 0)));
    const total = r2(subtotal - desconto), fator = subtotal ? total / subtotal : 1;
    const porEtapa = {}, porEtapaBruto = {};
    inc.forEach(i => { porEtapa[i.etapa] = r2((porEtapa[i.etapa] || 0) + Number(i.valor || 0) * fator);
      porEtapaBruto[i.etapa] = r2((porEtapaBruto[i.etapa] || 0) + Number(i.valor || 0)); });
    const entrada = r2(Math.min(total, f.entTipo === "%" ? total * (f.ent || 0) / 100 : (f.ent || 0)));
    const saldo = r2(total - entrada);
    const repasse = r2(inc.filter(i => i.coberto).reduce((a, i) => a + Number(i.valor_convenio || 0), 0));
    return { inc, subtotal, desconto, total, porEtapa, porEtapaBruto, entrada, saldo, repasse,
      avista: r2(total * (1 - (f.avistaDesc || 0) / 100)), boletoCom: r2(saldo * (1 + (f.boletoTaxa || 0) / 100)) };
  }

  async function abrirOrcamento(el){
    const st = el._odo, pend = st.procs.filter(p => p.status === "Planejado");
    const [cid, cfg] = await Promise.all([
      sb.from("cidadaos").select("*").eq("id", st.cidadaoId).single(),
      sb.from("configuracoes_unidade").select("*").eq("unidade_id", unidade.id).maybeSingle()]);
    if (cid.error) return alert("Erro: " + cid.error.message);
    const c = cid.data, pad = { ...ORC_PADRAO, ...(cfg.data?.orcamento_padrao || {}) };
    const itens = pend.map(p => ({ id: p.id, procedimento: p.procedimento, dente: p.dente || null, faces: p.faces || [],
      local: textoLocal(p) + ((p.quantidade || 1) > 1 ? " · " + p.quantidade + "×" : ""),
      pagador: p.pagador || "", coberto: !!p.coberto, sus: p.pagador === "SUS",
      valor: p.coberto || p.pagador === "SUS" ? 0 : p.valor_paciente, valor_convenio: Number(p.valor_convenio || 0),
      incluir: true, etapa: etapaDe(p) }));
    const ordenar = () => itens.sort((a, b) => a.etapa - b.etapa || (a.dente || 99) - (b.dente || 99));
    ordenar();

    abrirModal(`<h3>Montar orçamento</h3>
      <div class="sub">${esc(nomeCid(c))}${financas.tabelas.find(t => t.id === st.pagador)?.tipo === "Convênio" ? " · " + esc(nomePagador(st.pagador)) : ""}</div>

      <div class="oc-sec"><div class="oc-tit">Procedimentos</div><div id="oc_lista"></div></div>

      <div class="oc-sec"><div class="oc-tit">Valores</div>
        <div class="oc-campos">
          <div><label>Desconto</label><div class="oc-par"><input id="oc_desc" class="valor preco" data-tipo="oc_desc_tipo" inputmode="decimal" placeholder="0">
            <select id="oc_desc_tipo"><option>R$</option><option>%</option></select></div></div>
          <div><label>Entrada</label><div class="oc-par"><input id="oc_entrada" class="valor preco" data-tipo="oc_ent_tipo" inputmode="decimal" placeholder="0">
            <select id="oc_ent_tipo"><option>R$</option><option>%</option></select></div></div>
          <div><label>Validade</label><div class="oc-par"><input id="oc_val" class="valor" value="${pad.validade}"><span class="oc-un">dias</span></div></div>
        </div></div>

      <div class="oc-sec"><div class="oc-tit">Pagamento</div>
        <div class="oc-pags">
          <label class="oc-pag"><input type="checkbox" id="oc_av" checked><span>À vista</span><span class="oc-mini">desconto <input id="oc_av_desc" class="valor" value="${pad.avistaDesc || ""}" placeholder="0"> %</span></label>
          <label class="oc-pag"><input type="checkbox" id="oc_ca" checked><span>Cartão</span><span class="oc-mini">até <input id="oc_ca_max" class="valor" value="${pad.cartaoMax}"> parcelas sem juros</span></label>
          <label class="oc-pag"><input type="checkbox" id="oc_bo" checked><span>Boleto</span><span class="oc-mini">até <input id="oc_bo_max" class="valor" value="${pad.boletoMax}"> parcelas · taxa <input id="oc_bo_taxa" class="valor" value="${pad.boletoTaxa}"> %</span></label>
        </div>
        <div class="oc-voce" id="oc_voce"></div></div>

      <div class="oc-sec"><div class="oc-tit">Observações</div><input id="oc_obs" placeholder="Opcional"></div>

      <div id="oc_msg" class="msg"></div>
      <div class="oc-rodape">
        <div class="oc-total"><span>Total</span><b id="oc_total"></b><small id="oc_det"></small></div>
        <div class="oc-bts"><button class="sec" onclick="fecharModal()">Cancelar</button><button class="sec" id="oc_ver">Ver PDF</button>
          <button class="verde" id="oc_gerar">Salvar</button></div></div>`, true);
    $("modal").style.maxWidth = "760px";

    const campos = () => ({ desc: lerValor($("oc_desc").value) || 0, descTipo: $("oc_desc_tipo").value,
      ent: lerValor($("oc_entrada").value) || 0, entTipo: $("oc_ent_tipo").value,
      avistaDesc: lerValor($("oc_av_desc").value) || 0, boletoTaxa: lerValor($("oc_bo_taxa").value) || 0 });
    const localCurto = i => i.dente ? i.dente + (i.faces?.length ? " · " + siglasFaces(i.dente, i.faces) : "") : i.local;
    const desenharItens = () => {
      let etapa = null;
      const conta = calcOrcamento(itens, campos());
      $("oc_lista").innerHTML = itens.map((i, k) => {
        let s = "";
        if (i.incluir && i.etapa !== etapa){ etapa = i.etapa;
          s += `<div class="oc-etapa"><span><i class="dot" style="background:${COR_ETAPA[etapa - 1]}"></i>${nomeEtapa(etapa)}</span><span data-etot="${etapa}">${fmtR(conta.porEtapaBruto[etapa] || 0)}</span></div>`; }
        if (!i.incluir && etapa !== "fora"){ etapa = "fora"; s += `<div class="oc-etapa fora"><span>Fora deste orçamento</span></div>`; }
        const fixo = i.coberto ? "Coberto" : i.sus ? "Sem custo" : null;
        return s + `<div class="oc-item ${i.incluir ? "" : "inativo"}">
          <input type="checkbox" data-inc="${k}" ${i.incluir ? "checked" : ""}>
          <div class="oc-nome">${esc(i.procedimento)}<span>${esc(localCurto(i))}${i.pagador && i.pagador !== nomePagador(st.pagador) && !i.coberto ? " · " + esc(i.pagador) : ""}</span></div>
          ${fixo ? `<span class="oc-fixo">${fixo}</span>`
            : `<input class="valor oc-val preco" data-val="${k}" inputmode="numeric" value="${i.valor == null ? "" : fmtValor(i.valor)}" placeholder="sem preço" style="${i.valor == null ? "border-color:#e57373" : ""}">`}</div>`;
      }).join("");
      const tb = $("oc_lista");
      tb.querySelectorAll("[data-inc]").forEach(x => x.onchange = () => { itens[+x.dataset.inc].incluir = x.checked;
        itens.sort((a, b) => (b.incluir - a.incluir) || a.etapa - b.etapa || (a.dente || 99) - (b.dente || 99)); desenharItens(); });
      tb.querySelectorAll("[data-val]").forEach(x => {
        x.oninput = () => { const v = lerValor(x.value); itens[+x.dataset.val].valor = v == null || isNaN(v) ? null : v;
          x.style.borderColor = itens[+x.dataset.val].valor == null ? "#e57373" : ""; atualizar(); };
        x.onblur = () => { const v = itens[+x.dataset.val].valor; if (v != null) x.value = fmtValor(v); }; });
      atualizar();
    };
    const atualizar = () => {
      const f = campos(), conta = calcOrcamento(itens, f);
      $("oc_total").textContent = fmtR(conta.total);
      document.querySelectorAll("#oc_lista [data-etot]").forEach(x => x.textContent = fmtR(conta.porEtapaBruto[x.dataset.etot] || 0));
      $("oc_det").textContent = [conta.desconto ? "subtotal " + fmtR(conta.subtotal) + " · desconto " + fmtR(conta.desconto) : "",
        conta.entrada ? "entrada " + fmtR(conta.entrada) + " · saldo " + fmtR(conta.saldo) : ""].filter(Boolean).join(" · ");
      // só para o profissional (não sai no PDF): taxa do boleto e repasse do convênio
      const taxa = r2(conta.boletoCom - conta.saldo);
      $("oc_voce").innerHTML = [$("oc_bo").checked && conta.saldo && taxa ? `Boleto: taxa ${fmtR(taxa)} · você recebe ${fmtR(conta.saldo)}${conta.entrada ? " + entrada" : ""}` : "",
        conta.repasse ? `Convênio paga a você ${fmtR(conta.repasse)}` : ""].filter(Boolean).join(" · ");
      $("oc_voce").style.display = $("oc_voce").innerHTML ? "" : "none";
    };
    desenharItens();
    ["oc_desc","oc_av_desc","oc_bo_taxa","oc_bo_max","oc_ca_max"].forEach(id => $(id).oninput = atualizar);
    ["oc_desc_tipo","oc_ent_tipo","oc_av","oc_ca","oc_bo"].forEach(id => $(id).onchange = atualizar);
    $("oc_entrada").oninput = atualizar;

    // monta o orçamento a partir da janela (ou devolve a mensagem de erro)
    const montar = () => {
      const f = campos(), conta = calcOrcamento(itens, f);
      if (!conta.inc.length) return "Marque pelo menos um procedimento.";
      const semPreco = conta.inc.find(i => i.valor == null);
      if (semPreco) return `Preencha o valor de "${semPreco.procedimento}" (${semPreco.local}).`;
      if (!$("oc_av").checked && !$("oc_ca").checked && !$("oc_bo").checked) return "Escolha pelo menos uma forma de pagamento.";
      if (Number.isNaN(lerValor($("oc_entrada").value))) return "Confira o valor da entrada.";
      const dias = Math.max(1, +$("oc_val").value || 30), val = new Date(hojeISO() + "T12:00"); val.setDate(val.getDate() + dias);
      const pg = { avista: $("oc_av").checked, avistaDesc: f.avistaDesc, cartao: $("oc_ca").checked, cartaoMax: Math.max(1, +$("oc_ca_max").value || 1),
        boleto: $("oc_bo").checked, boletoMax: Math.max(1, +$("oc_bo_max").value || 1), boletoTaxa: f.boletoTaxa,
        entradaPct: f.entTipo === "%" ? f.ent : null };
      return { dias, reg: {
        unidade_id: unidade.id, cidadao_id: st.cidadaoId, validade: val.toISOString().slice(0, 10), pagador: nomePagador(st.pagador),
        itens: conta.inc.map(i => ({ procedimento_id: i.id, procedimento: i.procedimento, local: i.local, dente: i.dente, pagador: i.pagador,
          coberto: i.coberto, sus: i.sus, valor: Number(i.valor || 0), valor_convenio: i.valor_convenio, etapa: i.etapa })),
        subtotal: conta.subtotal, desconto: conta.desconto, total: conta.total, entrada: conta.entrada, pagamento: pg,
        observacoes: $("oc_obs").value.trim() || null,
        odontograma: { denticao: st.denticao, dentes: Object.values(st.mapa).map(({ dente, estados, faces, raiz }) => ({ dente, estados, faces, raiz })),
          geral: { protese_total_sup: !!st.geral.protese_total_sup, protese_total_inf: !!st.geral.protese_total_inf } } } };
    };
    const m = t => { $("oc_msg").className = "msg erro"; $("oc_msg").textContent = t; };
    // Ver PDF: abre o documento SEM salvar nada
    $("oc_ver").onclick = () => { const r = montar(); if (typeof r === "string") return m(r);
      imprimirOrcamento({ ...r.reg, numero: null, criado_em: new Date().toISOString(), profissional_id: usuario.id }); };
    // Salvar: só aqui o orçamento fica guardado
    $("oc_gerar").onclick = async () => {
      const r = montar(); if (typeof r === "string") return m(r);
      $("oc_gerar").disabled = true;
      const { error } = await sb.from("orcamentos").insert(r.reg);
      if (error){ $("oc_gerar").disabled = false; return m("Erro: " + error.message); }
      // lembra as formas de pagamento como padrão da unidade (se não tiver permissão, segue sem lembrar)
      sb.from("configuracoes_unidade").upsert({ unidade_id: unidade.id, orcamento_padrao: { validade: r.dias, avistaDesc: r.reg.pagamento.avistaDesc,
        cartaoMax: r.reg.pagamento.cartaoMax, boletoMax: r.reg.pagamento.boletoMax, boletoTaxa: r.reg.pagamento.boletoTaxa } }).then(() => {});
      fecharModal(); carregarOrcamentos(st.cidadaoId);
    };
  }

  // ---- PDF do orçamento (A4, Arial, com o odontograma) ----
  function htmlOdontogramaImpressao(o){
    const snap = o.odontograma || { dentes: [], geral: {} }, mapa = Object.fromEntries((snap.dentes || []).map(d => [d.dente, d]));
    const geral = snap.geral || {}, etapaDente = {};
    (o.itens || []).forEach(i => { if (i.dente) etapaDente[i.dente] = Math.min(etapaDente[i.dente] || 9, i.etapa); });
    const dente = n => {
      const pt = (superior(n) && geral.protese_total_sup) || (!superior(n) && geral.protese_total_inf);
      const reg = pt ? { ...(mapa[n] || { estados: [], faces: {} }), proteseTotal: true } : mapa[n];
      let img;
      if (sprite?.base?.has(n)){ const cv = document.createElement("canvas"); cv.width = CV_W; cv.height = CV_H;
        pintarDenteImagem(cv, n, reg); img = `<img src="${cv.toDataURL("image/png")}">`; }
      else img = svgDenteAnat(n, reg);
      const e = etapaDente[n], num = `<div class="n" ${e ? `style="background:${COR_ETAPA[e - 1]}22;color:${COR_ETAPA[e - 1]};border-color:${COR_ETAPA[e - 1]}"` : ""}>${n}</div>`;
      return `<div class="d">${superior(n) ? img + num : num + img}</div>`;
    };
    const lin = l => `<div class="lin"><div class="meia esq">${l[0].map(dente).join("")}</div><div class="meia">${l[1].map(dente).join("")}</div></div>`;
    const A = ARCADAS, d = snap.denticao || "perm";
    const corpo = d === "dec" ? lin(A.decSup) + '<div class="sep"></div>' + lin(A.decInf)
      : d === "mista" ? lin(A.permSup) + lin(A.decSup) + '<div class="sep"></div>' + lin(A.decInf) + lin(A.permInf)
      : lin(A.permSup) + '<div class="sep"></div>' + lin(A.permInf);
    const etapas = [...new Set((o.itens || []).map(i => i.etapa))].sort();
    const ac = estiloOdo === "Acadêmico", q = (c, cheio) => `<i style="background:${cheio ? c : "#fff"};border:2px solid ${c}"></i>`;
    return `<div class="odo">${corpo}</div>
      <div class="leg">${q("#D9534F", !ac)}A tratar ${q("#3A70C9", true)}Tratado ${q(COR_PRETA, !ac)}Insatisfatório
        <span class="sp"></span>${etapas.map(e => `<i style="background:${COR_ETAPA[e - 1]}22;border-color:${COR_ETAPA[e - 1]}"></i>${nomeEtapa(e)}`).join(" ")}</div>`;
  }

  async function imprimirOrcamento(o){
    const lerProf = campos => sb.from("profissionais").select(campos).eq("id", o.profissional_id).maybeSingle();
    let [{ data: cid }, { data: prof, error: eProf }] = await Promise.all([
      sb.from("cidadaos").select("*").eq("id", o.cidadao_id).single(),
      lerProf("nome, conselho, registro_conselho, uf_conselho, preferencias, foto")]);
    if (eProf) ({ data: prof } = await lerProf("nome, conselho, registro_conselho, uf_conselho"));   // modulo20 ainda não rodado
    const pron = prof?.preferencias?.pronome || (o.profissional_id === usuario.id ? prefs.pronome : null);
    const tituloProf = pron === "Ela" ? "Cirurgiã-dentista" : pron === "Ele" ? "Cirurgião-dentista" : "Cirurgião(ã)-dentista";
    const registroProf = prof?.conselho ? esc(prof.conselho) + " " + esc(prof.registro_conselho || "") + (prof.uf_conselho ? "/" + esc(prof.uf_conselho) : "") : "";
    o = { ...o, subtotal: Number(o.subtotal), desconto: Number(o.desconto), total: Number(o.total), entrada: Number(o.entrada) };
    const c = cid || {}, pg = o.pagamento || {}, saldo = r2(o.total - o.entrada);
    const conv = c.pagamento === "Convênio" ? financas?.tabelas?.find(t => t.id === c.convenio_id)?.nome : null;
    const etapas = [...new Set(o.itens.map(i => i.etapa))].sort();
    const fator = o.subtotal ? o.total / o.subtotal : 1;
    const valorItem = i => i.coberto ? "Coberto" : i.sus ? "Sem custo" : fmtR(i.valor);
    const tabela = etapas.map(e => { const its = o.itens.filter(i => i.etapa === e), sub = r2(its.reduce((a, i) => a + Number(i.valor || 0), 0));
      const tudoCoberto = sub === 0 && its.every(i => i.coberto || i.sus);
      return `<tr class="et"><td colspan="2" style="border-left:5px solid ${COR_ETAPA[e - 1]}">${nomeEtapa(e)}</td><td class="v">${tudoCoberto ? (its.some(i => i.coberto) ? "Coberto" : "SUS") : fmtR(sub)}</td></tr>`
        + its.map(i => `<tr><td>${esc(nomeImpresso(i.procedimento))}</td><td class="loc">${esc(i.local)}</td><td class="v ${i.coberto ? "cob" : ""}">${valorItem(i)}</td></tr>`).join(""); }).join("");
    const cobertos = o.itens.filter(i => i.coberto).length;
    const boleto = n => fmtR(saldo * (1 + (pg.boletoTaxa || 0) / 100) / n);    // taxa embutida, sem aparecer
    const antes = o.entrada > 0 ? `entrada de <b>${fmtR(o.entrada)}</b> e o saldo em<br>` : "";
    const formas = [
      pg.avista ? `<div class="fp"><b>À vista</b><span>${fmtR(o.total * (1 - (pg.avistaDesc || 0) / 100))}${pg.avistaDesc ? ` <small>(${fmtValor(pg.avistaDesc).replace(",00", "")}% de desconto)</small>` : ""}</span></div>` : "",
      pg.cartao && saldo > 0 ? `<div class="fp"><b>Cartão de crédito</b><span>${antes}${pg.cartaoMax > 1 ? `até <b>${pg.cartaoMax}x de ${fmtR(saldo / pg.cartaoMax)}</b> sem juros` : fmtR(saldo)}</span></div>` : "",
      pg.boleto && saldo > 0 ? `<div class="fp"><b>Boleto parcelado</b><span>${antes}${opcoesBoleto(pg.boletoMax).map(n => `<b>${n}x</b> de ${boleto(n)}`).join("<br>")}</span></div>` : ""
    ].join("");
    // identidade no topo: nome da clínica ou nome do profissional (escolhida na janela; lembra a última)
    const bc = barraCabecalho("omni_orc_id", !!prof?.nome, "Toque em qualquer texto ou valor do orçamento para alterar antes de imprimir.", [36, 40]);
    const idTopo = bc.id, barraId = bc.html, corId = corDoc();
    // cabeçalho: imagem à esquerda, informações ao lado
    const fotoProf = prof?.foto || (o.profissional_id === usuario.id ? usuario.foto : null);
    const endCli = String(aparUni.endereco || "").trim();
    const imgCli = logoUni ? logoDoc(48) : `<div class="logo"><svg viewBox="0 0 24 24" fill="#fff"><path d="M12 5.2c-1.3-1-2.6-1.5-4-1.3C5.3 4.2 4 6.5 4.2 9.3c.2 2.4 1 4.2 1.5 6.3.4 1.9.7 4.3 2.1 4.3 1.6 0 1.7-3.4 2.4-5 .4-.9 1-1.2 1.8-1.2s1.4.3 1.8 1.2c.7 1.6.8 5 2.4 5 1.4 0 1.7-2.4 2.1-4.3.5-2.1 1.3-3.9 1.5-6.3.2-2.8-1.1-5.1-3.8-5.4-1.4-.2-2.7.3-4 1.3z"/></svg></div>`;
    const imgPro = fotoProf ? `<img class="foto-pro" src="${fotoProf}">` : `<div class="foto-pro ini">${esc(iniciais(prof?.nome || ""))}</div>`;
    const w = window.open("", "_blank", "width=900,height=1000");
    if (!w){ alert("O navegador bloqueou a janela do orçamento. Permita pop-ups para este site."); return; }
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orçamento${o.numero ? " " + nOrc(o.numero) : ""} · ${esc(nomeCid(c))}</title>${estiloImpressao(CSS_IMP_ORCAMENTO())}
<style>.topo .marca{gap:12px;text-align:left}.topo .marca .logo{width:48px;height:48px;flex:none}.topo .marca .logo svg{width:30px;height:30px}
.foto-pro{width:52px;height:52px;border-radius:50%;object-fit:cover;flex:none}.foto-pro.ini{display:grid;place-items:center;background:${corId};color:#fff;font-weight:bold;font-size:13pt}
.topo .marca small{line-height:1.35}</style>
</head><body data-id="${idTopo}" contenteditable="true" spellcheck="false">${barraId}
      <div class="topo"><div class="marca id-cli">${imgCli}
          <div><b>${esc(unidade.nome)}</b><small>${endCli ? esc(endCli) : unidade.cnes ? "CNES " + esc(unidade.cnes) : "Odontologia"}</small></div></div>
        ${prof?.nome ? `<div class="marca id-pro">${imgPro}
          <div><b>${esc(prof.nome)}</b><small>${tituloProf}</small>${registroProf ? `<small>${registroProf}</small>` : ""}</div></div>` : ""}<div class="id-vazio"></div>
        <div class="num"><b>ORÇAMENTO${o.numero ? " " + nOrc(o.numero) : ""}</b>emitido em ${new Date(o.criado_em).toLocaleDateString("pt-BR")} · válido até ${dataBR(o.validade)}</div></div>
      <h1>Plano de tratamento odontológico</h1>
      <div class="pac"><span><b>Paciente:</b> ${esc(nomeCid(c))}</span>${c.data_nascimento ? `<span><b>Idade:</b> ${esc(idade(c.data_nascimento))}</span>` : ""}
        ${c.telefone ? `<span><b>Telefone:</b> ${esc(c.telefone)}</span>` : ""}
        ${conv ? `<span><b>Convênio:</b> ${esc(conv)}${c.convenio_carteirinha ? " · cart. " + esc(c.convenio_carteirinha) : ""}</span>` : c.pagamento ? `<span><b>Atendimento:</b> ${esc(c.pagamento)}</span>` : ""}</div>
      <h2>Odontograma</h2>${htmlOdontogramaImpressao(o)}
      <h2>Procedimentos por etapa</h2><table>${tabela}</table>
      <div class="fim">
      <div class="resumo">
        <div class="val">
          <div class="l"><span>Subtotal</span><span>${fmtR(o.subtotal)}</span></div>
          ${o.desconto > 0 ? `<div class="l" style="color:#1e8e4e"><span>Desconto</span><span>− ${fmtR(o.desconto)}</span></div>` : ""}
          <div class="l tot"><span>Total</span><b>${fmtR(o.total)}</b></div>
          ${cobertos ? `<div class="l" style="color:#1e8e4e;font-size:8.5pt"><span>${cobertos} procedimento(s) coberto(s) pelo ${esc(conv || "convênio")}</span><span>sem custo</span></div>` : ""}
          ${o.entrada > 0 ? `<div class="l" style="margin-top:6px"><span>Entrada${pg.entradaPct ? ` (${fmtValor(pg.entradaPct).replace(",00", "")}%)` : ""}</span><b>${fmtR(o.entrada)}</b></div>
            <div class="l"><span>Saldo a parcelar</span><span>${fmtR(saldo)}</span></div>` : ""}
        </div>
        ${formas ? `<div class="pag"><b style="font-size:8.5pt;letter-spacing:.1em;color:${corDoc()}">COMO PAGAR</b><div class="fps">${formas}</div></div>` : ""}
      </div>
      ${o.observacoes ? `<div class="obs"><b>Observações:</b> ${esc(o.observacoes)}</div>` : ""}
      <div class="decl"><b>Declaração de ciência.</b> Declaro que fui informado(a) sobre o plano de tratamento odontológico apresentado,
        os procedimentos indicados, a ordem em que serão realizados, os valores e as formas de pagamento descritos neste orçamento,
        e que tive a oportunidade de esclarecer minhas dúvidas. Estou ciente de que, durante o tratamento, podem surgir necessidades
        que alterem o plano, e que qualquer mudança de procedimento ou valor será comunicada e combinada comigo antes de ser realizada.
        <div class="data">Local e data: ______________________________, _____ / _____ / ________</div></div>
      <div class="ass"><div>${esc(nomeCid(c))}<br><small>paciente ou responsável</small></div>
        <div>${esc(prof?.nome || "")}<br><span class="tit-prof">${tituloProf}</span>${registroProf ? `<br><small>${registroProf}</small>` : ""}</div></div>
      <div class="rod">Orçamento válido até ${dataBR(o.validade)}. Valores sujeitos a alteração após essa data ou se o plano de tratamento mudar.</div>
      </div>
      ${bc.fim}</body></html>`);
    w.document.close();
  }

  // ---- lista de orçamentos na folha de rosto ----
  async function carregarOrcamentos(cidadaoId){
    const box = document.querySelector(`[data-orc-cid="${cidadaoId}"]`); if (!box) return;
    const { data, error } = await sb.from("orcamentos").select("*").eq("cidadao_id", cidadaoId).order("criado_em", { ascending: false }).limit(20);
    if (error){ box.innerHTML = `<div class="nada">Erro: ${esc(error.message)}</div>`; return; }
    const fechado = o => o.status === "Aprovado";
    box.innerHTML = data.length ? data.map(o => `<div class="linha">
        <div class="grow"><a class="orc-nome" href="#" data-opdf="${o.id}">Orçamento ${nOrc(o.numero)} · ${fmtR(o.total)}</a>
          <small>${new Date(o.criado_em).toLocaleDateString("pt-BR")} · ${o.itens.length} procedimento(s)${o.entrada > 0 ? " · entrada " + fmtR(o.entrada) : ""}
            ${fechado(o) ? "" : o.validade < hojeISO() ? ` · <span style="color:#9a5b00">venceu em ${dataBR(o.validade)}</span>` : " · válido até " + dataBR(o.validade)}</small></div>
        <button class="orc-st ${fechado(o) ? "fechado" : ""}" data-ost="${o.id}" title="Clique para mudar">${fechado(o) ? "Fechado" : "Em aberto"}</button>
        <button class="x" data-odel="${o.id}" title="Excluir orçamento">×</button></div>`).join("")
      : '<div class="nada">Nenhum orçamento gerado.</div>';
    const titOrc = box.closest(".bloco")?.querySelector("h4 span");
    if (titOrc) titOrc.innerHTML = titQtd("Orçamentos", data.length);
    const achar = id => data.find(o => o.id === id);
    box.querySelectorAll("[data-opdf]").forEach(a => a.onclick = e => { e.preventDefault(); imprimirOrcamento(achar(a.dataset.opdf)); });
    box.querySelectorAll("[data-ost]").forEach(b => b.onclick = async () => {
      const o = achar(b.dataset.ost), novo = fechado(o) ? "Em aberto" : "Aprovado";
      b.disabled = true;
      const { error } = await sb.from("orcamentos").update({ status: novo, decidido_em: novo === "Aprovado" ? new Date().toISOString() : null }).eq("id", o.id);
      if (error){ b.disabled = false; return alert("Erro: " + error.message); }
      carregarOrcamentos(cidadaoId);
    });
    box.querySelectorAll("[data-odel]").forEach(b => b.onclick = async () => {
      const o = achar(b.dataset.odel);
      if (!await confirmar(`Excluir o orçamento ${nOrc(o.numero)} (${fmtR(o.total)})?\nO plano de tratamento continua igual. Não dá para desfazer.`)) return;
      const { data: apagados, error } = await sb.from("orcamentos").delete().eq("id", o.id).select("id");
      if (error) return alert("Erro: " + error.message);
      if (!apagados?.length) return alert("Só quem criou o orçamento ou o administrador do consultório pode excluir.");
      carregarOrcamentos(cidadaoId);
    });
  }

  // ================= AVISOS DE CONTRAINDICAÇÃO (ao escolher um procedimento) =================
  // Não trava nada: só avisa, como na receita. Usa a folha de rosto (problemas, medicamentos, alergias).
  async function carregarSaude(cid){
    const [pr, me, al] = await Promise.all([
      sb.from("problemas").select("descricao, situacao").eq("cidadao_id", cid).neq("situacao", "Resolvido"),
      sb.from("medicamentos_uso").select("nome").eq("cidadao_id", cid).eq("ativo", true),
      sb.from("alergias").select("substancia").eq("cidadao_id", cid).eq("ativo", true)]);
    return { problemas: pr.data || [], meds: me.data || [], alergias: al.data || [] };
  }
  function alertasProcedimento(nome, sd){
    if (!sd || !nome) return [];
    const al = [], add = (nivel, txt) => al.push({ nivel, txt });
    const prob = sd.problemas.map(p => p.descricao).join(" | "), tem = re => re.test(prob);
    const medTxt = sd.meds.map(m => m.nome).join(" | "), medCl = new Set(sd.meds.flatMap(m => classesDe(m.nome)));
    const aleTxt = sd.alergias.map(a => a.substancia).join(" | ");
    const cirurgico = /Exodontia|resto radicular|subgengival|Drenagem|Implante|Enxerto|Cirurgia/i.test(nome);
    const invasivo = cirurgico || /endodôntico|Pulpotomia|Raspagem/i.test(nome);
    const anestesia = invasivo || /Restauração|Coroa|Faceta/i.test(nome);
    const gest = tem(/gestan|grávid|gravid/i);
    if (gest && /Radiografia|Tomografia|panor/i.test(nome)) add("alto", "Gestante: radiografia só se indispensável, com avental de chumbo e protetor de tireoide. Panorâmica e tomografia: preferir adiar.");
    if (gest && /Clareamento/i.test(nome)) add("alto", "Gestante: clareamento não é indicado durante a gestação.");
    else if (gest && /Coroa|Faceta|Implante|Enxerto|Prótese/i.test(nome)) add("medio", "Gestante: procedimento eletivo — avaliar fazer após o parto (o 2º trimestre é o período mais seguro para o necessário).");
    if (cirurgico && (medCl.has("varfarina") || medCl.has("doac") || tem(/coagula|hemof/i))) add("alto", "Risco de sangramento: anticoagulante ou distúrbio de coagulação. Avaliar INR / conduta com o médico antes.");
    else if (cirurgico && (medCl.has("antiplaquetario") || medCl.has("aas"))) add("medio", "Usa antiagregante (AAS/clopidogrel): planejar hemostasia local.");
    if (/Exodontia|resto radicular|Implante|Enxerto/i.test(nome) && /alendron|risedron|zoledr|ibandron|bisfosf|denosum/i.test(medTxt)) add("alto", "Usa bisfosfonato/antirreabsortivo: risco de osteonecrose dos maxilares.");
    if (invasivo && tem(/valv|endocardite/i)) add("alto", "Prótese valvar / endocardite prévia: indicar profilaxia antibiótica antes do procedimento.");
    if (anestesia && /anest|lidoca|artica|mepiva|priloc|bupiva/i.test(aleTxt)) add("alto", "Alergia a anestésico local registrada.");
    if (/l[áa]tex/i.test(aleTxt)) add("medio", "Alergia a látex: usar luvas e materiais sem látex.");
    if (cirurgico && tem(/diabet/i)) add("medio", "Diabético: conferir a glicemia antes do procedimento.");
    if (cirurgico && tem(/hipertens/i)) add("medio", "Hipertenso: aferir a pressão antes do procedimento.");
    return al;
  }
  function htmlAlertasProc(nomes, sd){
    const vistos = new Set(), al = [];
    nomes.forEach(n => alertasProcedimento(n, sd).forEach(a => { if (!vistos.has(a.txt)){ vistos.add(a.txt); al.push(a); } }));
    return al.sort((a, b) => (a.nivel === "alto" ? 0 : 1) - (b.nivel === "alto" ? 0 : 1))
      .map(a => `<div class="alerta-proc ${a.nivel}">${a.nivel === "alto" ? "⚠" : "●"} ${esc(a.txt)}</div>`).join("");
  }

  // ================= PLANOS E ORÇAMENTOS =================
  let planosDados = null, planosFiltro = "semorc";
  const LISTAS_PLANO = [
    { k: "semorc",   nome: "Plano sem orçamento", cor: "#2E5E66", desc: "Têm procedimentos no plano e ainda não receberam orçamento." },
    { k: "aberto",   nome: "Orçamento em aberto", cor: "#5A7FA8", desc: "Receberam orçamento e ainda não decidiram." },
    { k: "vencido",  nome: "Orçamento vencido",   cor: "#C49A48", desc: "O orçamento passou da validade sem resposta." },
    { k: "aprovado", nome: "Fechados",            cor: "#1e8e4e", desc: "Fecharam o tratamento." },
    { k: "parado",   nome: "Parados",             cor: "#8B7BB0", desc: "Fecharam e estão sem consulta marcada, ou faltaram e não remarcaram." }
  ];

  async function abrirPlanos(){
    const tela = $("abaPlanos");
    tela.innerHTML = '<div class="vazio">Carregando planos e orçamentos...</div>';
    await financasPronto;
    const orcOk = finOk() && financas.orcOk;
    const hojeP = hojeISO();
    const [pr, oc, fut, fal] = await Promise.all([
      sb.from("procedimentos_odonto").select("cidadao_id, valor_paciente, coberto, cidadaos(nome, nome_social, telefone, data_nascimento)")
        .eq("unidade_id", unidade.id).eq("status", "Planejado").limit(20000),
      orcOk ? sb.from("orcamentos").select("id, numero, cidadao_id, status, total, entrada, validade, criado_em, cidadaos(nome, nome_social, telefone, data_nascimento)")
        .eq("unidade_id", unidade.id).order("criado_em", { ascending: false }).limit(3000) : { data: [] },
      sb.from("agendamentos").select("cidadao_id").eq("unidade_id", unidade.id).gte("data", hojeP).in("status", ["Agendado", "Avisado", "Confirmado"]).limit(5000),
      sb.from("agendamentos").select("cidadao_id, data, cidadaos(nome, nome_social, telefone, data_nascimento)").eq("unidade_id", unidade.id)
        .eq("status", "Faltou").gte("data", somaDias(hojeP, -90)).order("data", { ascending: false }).limit(2000)]);
    const erro = pr.error || oc.error || fut.error || fal.error;
    if (erro){ tela.innerHTML = `<div class="vazio">Erro: ${esc(erro.message)}</div>`; return; }
    const pessoas = new Map(), pegar = (id, c) => pessoas.get(id) || (pessoas.set(id, { id, c, n: 0, valor: 0, orcs: [] }), pessoas.get(id));
    pr.data.forEach(p => { const x = pegar(p.cidadao_id, p.cidadaos); x.n++; if (!p.coberto) x.valor += Number(p.valor_paciente || 0); });
    oc.data.forEach(o => pegar(o.cidadao_id, o.cidadaos).orcs.push(o));   // já vem do mais novo para o mais antigo
    const L = { semorc: [], aberto: [], vencido: [], aprovado: [], parado: [] }, hoje = hojeISO();
    pessoas.forEach(x => { if (!x.c) return; const o = x.orcs[0];
      if (!o){ if (x.n) L.semorc.push(x); return; }
      x.ult = o;
      if (o.status === "Aprovado") L.aprovado.push(x); else (o.validade < hoje ? L.vencido : L.aberto).push(x); });
    // parados: fecharam e ainda têm o que fazer, sem consulta marcada · faltaram (90 dias) e não remarcaram
    const comConsulta = new Set(fut.data.map(a => a.cidadao_id)), noParado = new Set();
    L.aprovado.forEach(x => { if (x.n && !comConsulta.has(x.id)){ L.parado.push({ ...x, motivo: `Orçamento fechado · ${x.n} procedimento(s) a fazer` }); noParado.add(x.id); } });
    fal.data.forEach(a => { if (!a.cidadaos || comConsulta.has(a.cidadao_id) || noParado.has(a.cidadao_id)) return;
      noParado.add(a.cidadao_id); L.parado.push({ id: a.cidadao_id, c: a.cidadaos, n: 0, orcs: [], motivo: `Faltou em ${dataBR(a.data)} e não remarcou` }); });
    Object.values(L).forEach(l => l.sort((a, b) => nomeCid(a.c).localeCompare(nomeCid(b.c))));
    planosDados = { L, orcOk };
    desenharPlanos();
  }

  function desenharPlanos(){
    const { L, orcOk } = planosDados, lista = LISTAS_PLANO.find(l => l.k === planosFiltro), itens = L[planosFiltro];
    $("abaPlanos").innerHTML = `
      <div class="barra"><h2>Financeiro</h2><button class="sec" onclick="abrirPlanos()">Atualizar</button><button id="pl_novo">+ Novo plano</button></div>
      ${orcOk ? "" : '<div class="alerta neutro" style="margin-bottom:10px">Para os orçamentos, rode o modulo15_orcamentos.sql no Supabase.</div>'}
      <div class="cards-acomp">${LISTAS_PLANO.map(l => `<button class="card-acomp ${l.k === planosFiltro ? "on" : ""}" data-pf="${l.k}" style="--c:${l.cor}">
        <b>${L[l.k].length}</b><span>${l.nome}</span></button>`).join("")}</div>
      <div class="nada" style="margin:4px 0 10px">${esc(lista.desc)}</div>
      <div class="lista">${itens.length ? itens.map(x => { const o = x.ult;
        const info = x.motivo ? x.motivo : o ? `Orçamento ${nOrc(o.numero)} · ${fmtR(o.total)} · ${new Date(o.criado_em).toLocaleDateString("pt-BR")}${o.status === "Em aberto" ? " · válido até " + dataBR(o.validade) : ""}`
          : `${x.n} procedimento(s) no plano${x.valor ? " · " + fmtR(x.valor) : ""}`;
        return `<div class="item" style="cursor:default">
          <div class="avatar">${esc(iniciais(nomeCid(x.c)))}</div>
          <div class="dados"><b>${esc(nomeCid(x.c))} <span style="font-weight:400;color:var(--suave);font-size:12px">· ${esc(idade(x.c.data_nascimento))}${x.c.telefone ? " · " + esc(x.c.telefone) : ""}</span></b>
            <span>${esc(info)}</span></div>
          <div class="acoes-f" style="display:flex;gap:6px">
            ${x.c.telefone && o && o.status !== "Aprovado" && !x.motivo ? `<button class="sec mini" data-pw="${x.id}">WhatsApp</button>` : ""}
            ${planosFiltro === "parado" ? `<button class="sec mini" data-pag="${x.id}">Agendar</button>` : ""}
            <button class="mini" data-pa="${x.id}">Abrir plano</button></div></div>`; }).join("")
        : '<div class="vazio">Ninguém nesta lista.</div>'}</div>`;
    $("abaPlanos").querySelectorAll("[data-pf]").forEach(b => b.onclick = () => { planosFiltro = b.dataset.pf; desenharPlanos(); });
    $("abaPlanos").querySelectorAll("[data-pa]").forEach(b => b.onclick = () => abrirPlanoPaciente(b.dataset.pa));
    $("abaPlanos").querySelectorAll("[data-pag]").forEach(b => b.onclick = () => { const x = itens.find(i => i.id === b.dataset.pag); agendarPaciente({ ...x.c, id: x.id }); });
    $("abaPlanos").querySelectorAll("[data-pw]").forEach(b => b.onclick = () => {
      const x = itens.find(i => i.id === b.dataset.pw), o = x.ult, nome = nomeCid(x.c).split(" ")[0];
      let tel = soDigitos(x.c.telefone); if (tel.length <= 11) tel = "55" + tel;
      const txt = o.status === "Recusado" ? `Olá, ${nome}! Aqui é da ${unidade.nome}. Tudo bem? Passando para saber como está a sua saúde bucal. Se quiser, podemos rever o seu plano de tratamento com novas condições.`
        : o.validade < hojeISO() ? `Olá, ${nome}! Aqui é da ${unidade.nome}. O seu orçamento ${nOrc(o.numero)} venceu em ${dataBR(o.validade)}. Quer que a gente atualize e marque o início do tratamento?`
        : `Olá, ${nome}! Aqui é da ${unidade.nome}. Passando para saber se ficou alguma dúvida sobre o seu orçamento ${nOrc(o.numero)}. Podemos agendar o início do tratamento?`;
      window.open(`https://wa.me/${tel}?text=${encodeURIComponent(txt)}`, "_blank");
    });
    $("pl_novo").onclick = () => {
      abrirModal(`<h3>Novo plano de tratamento</h3><div class="sub">Escolha o paciente</div>${htmlEscolherCidadao()}
        <div id="pn_msg" class="msg"></div><div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button id="pn_ok">Abrir plano</button></div>`);
      ligarEscolherCidadao();
      $("pn_ok").onclick = () => { if (!cidadaoEscolhido){ $("pn_msg").className = "msg erro"; $("pn_msg").textContent = "Escolha o paciente."; return; }
        const id = cidadaoEscolhido.id; fecharModal(); abrirPlanoPaciente(id); };
    };
  }

  // tela do plano de um paciente: odontograma + plano + orçamentos (sem dados do atendimento)
  async function abrirPlanoPaciente(cid, voltar){
    const volta = voltar || (() => abrirAba("planos"));
    abrirAba("planos", false);
    const tela = $("abaPlanos");
    tela.innerHTML = '<div class="vazio">Abrindo o plano...</div>'; window.scrollTo(0, 0);
    await financasPronto;
    const { data: c, error } = await sb.from("cidadaos").select("*").eq("id", cid).single();
    if (error){ tela.innerHTML = `<div class="vazio">Erro: ${esc(error.message)}</div>`; return; }
    const orcOk = finOk() && financas.orcOk;
    // Marca o body para estilos específicos do plano no celular
    document.body.classList.add("plano-ativo");
    tela.innerHTML = `
      <!-- Faixa de topo mobile (só aparece em telas ≤700px via CSS) -->
      <div class="barra-plano-cel">
        <h2>Plano e orçamento</h2>
        <button class="sec btn-plano-mini" id="pl_agendar">Agendar</button>
        <button class="sec btn-plano-mini" id="pl_folha">Prontuário</button>
      </div>
      <!-- Barra desktop normal (oculta no celular via .plano-ativo .barra) -->
      <div class="barra"><h2>Plano e orçamento</h2><button class="sec" id="pl_agendar_desk">Agendar</button><button class="sec" id="pl_folha_desk">Prontuário</button><button class="sec" id="pl_voltar">← Voltar</button></div>
      <div class="fr-topo"><div class="avatar">${esc(iniciais(nomeCid(c)))}</div>
        <div class="quem"><b>${esc(nomeCid(c))}</b>
          <span>${[idade(c.data_nascimento), c.telefone].filter(Boolean).map(esc).join(" · ")}</span>
          ${htmlPagamentoPaciente(c)}</div></div>
      <div class="bloco" style="margin-top:8px"><div id="pl_odo"></div></div>
      ${orcOk ? `<div class="bloco" style="margin-top:8px"><h4><span>Orçamentos</span></h4><div data-orc-cid="${cid}"><div class="nada">Carregando...</div></div></div>` : ""}`;
    $("pl_voltar").onclick = volta;
    $("pl_agendar").onclick = () => agendarPaciente(c);
    $("pl_folha").onclick = () => irProntuario(cid, { aba: "planos", rotulo: "o plano", depois: () => abrirPlanoPaciente(cid, voltar) });
    if ($("pl_agendar_desk")) $("pl_agendar_desk").onclick = () => agendarPaciente(c);
    if ($("pl_folha_desk")) $("pl_folha_desk").onclick = () => irProntuario(cid, { aba: "planos", rotulo: "o plano", depois: () => abrirPlanoPaciente(cid, voltar) });
    montarOdontograma($("pl_odo"), cid, { editavel: true, modoPlano: true, dataNasc: c.data_nascimento });
    carregarOrcamentos(cid);
  }

  // ================= PRESCRIÇÃO =================
  // Modelos de referência para ADULTO. O profissional sempre revisa dose, duração e o paciente antes de emitir.
  // Base dos alertas: bulas ANVISA, Formulário Terapêutico Nacional/RENAME (Ministério da Saúde), Portaria SVS/MS 344/98,
  // avisos de segurança FDA e MHRA/NHS, e AHA 2021 (profilaxia de endocardite). É apoio à decisão, não substitui o julgamento clínico.
  const MEDS = [
    // Analgésicos
    { nome:"Dipirona 500 mg", qtd:"12 comprimidos", pos:"Tomar 1 comprimido de 6 em 6 horas, em caso de dor, por até 3 dias.", cl:["dipirona"] },
    { nome:"Paracetamol 750 mg", qtd:"12 comprimidos", pos:"Tomar 1 comprimido de 6 em 6 horas, em caso de dor, por até 3 dias. Não ultrapassar 4 comprimidos por dia.", cl:["paracetamol"] },
    { nome:"Paracetamol 500 mg + Codeína 30 mg", qtd:"12 comprimidos", pos:"Tomar 1 comprimido de 6 em 6 horas, em caso de dor intensa, por até 3 dias. Pode causar sonolência: não dirigir.", cl:["opioide","codeina","paracetamol"], ctrl:"A" },
    { nome:"Tramadol 50 mg", qtd:"9 cápsulas", pos:"Tomar 1 cápsula de 8 em 8 horas, em caso de dor intensa, por até 3 dias. Pode causar sonolência e enjoo: não dirigir.", cl:["opioide","tramadol"], ctrl:"A" },
    // Anti-inflamatórios
    { nome:"Ibuprofeno 600 mg", qtd:"9 comprimidos", pos:"Tomar 1 comprimido de 8 em 8 horas, após as refeições, por 3 dias.", cl:["aine"] },
    { nome:"Nimesulida 100 mg", qtd:"6 comprimidos", pos:"Tomar 1 comprimido de 12 em 12 horas, após as refeições, por 3 dias.", cl:["aine","nimesulida"] },
    { nome:"Diclofenaco potássico 50 mg", qtd:"9 comprimidos", pos:"Tomar 1 comprimido de 8 em 8 horas, após as refeições, por 3 dias.", cl:["aine"] },
    { nome:"Cetoprofeno 100 mg", qtd:"6 comprimidos", pos:"Tomar 1 comprimido de 12 em 12 horas, após as refeições, por 3 dias.", cl:["aine"] },
    { nome:"Naproxeno 500 mg", qtd:"6 comprimidos", pos:"Tomar 1 comprimido de 12 em 12 horas, após as refeições, por 3 dias.", cl:["aine"] },
    { nome:"Cetorolaco de trometamina 10 mg (sublingual)", qtd:"9 comprimidos", pos:"Dissolver 1 comprimido embaixo da língua de 8 em 8 horas, em caso de dor, por até 3 dias.", cl:["aine"], via:"Uso sublingual" },
    { nome:"Celecoxibe 200 mg", qtd:"6 cápsulas", pos:"Tomar 1 cápsula de 12 em 12 horas, por 3 dias.", cl:["aine","coxibe"] },
    { nome:"Etoricoxibe 90 mg", qtd:"3 comprimidos", pos:"Tomar 1 comprimido ao dia, por 3 dias.", cl:["aine","coxibe"] },
    // Corticoides
    { nome:"Dexametasona 4 mg", qtd:"1 comprimido", pos:"Tomar 1 comprimido 1 hora antes do procedimento.", cl:["corticoide"] },
    { nome:"Betametasona 2 mg", qtd:"2 comprimidos", pos:"Tomar 2 comprimidos (4 mg) 1 hora antes do procedimento.", cl:["corticoide"] },
    { nome:"Prednisona 20 mg", qtd:"3 comprimidos", pos:"Tomar 1 comprimido pela manhã, por 3 dias.", cl:["corticoide"] },
    // Antibióticos
    { nome:"Amoxicilina 500 mg", qtd:"21 cápsulas", pos:"Tomar 1 cápsula de 8 em 8 horas, por 7 dias.", cl:["penicilina"] },
    { nome:"Amoxicilina 875 mg + Clavulanato de potássio 125 mg", qtd:"14 comprimidos", pos:"Tomar 1 comprimido de 12 em 12 horas, por 7 dias.", cl:["penicilina","clavulanato"] },
    { nome:"Fenoximetilpenicilina potássica 500.000 UI", qtd:"28 comprimidos", pos:"Tomar 1 comprimido de 6 em 6 horas, por 7 dias, 1 hora antes ou 2 horas depois das refeições.", cl:["penicilina"] },
    { nome:"Cefalexina 500 mg", qtd:"28 cápsulas", pos:"Tomar 1 cápsula de 6 em 6 horas, por 7 dias.", cl:["cefalosporina"] },
    { nome:"Clindamicina 300 mg", qtd:"21 cápsulas", pos:"Tomar 1 cápsula de 8 em 8 horas, por 7 dias.", cl:["lincosamida"] },
    { nome:"Azitromicina 500 mg", qtd:"3 comprimidos", pos:"Tomar 1 comprimido ao dia, por 3 dias.", cl:["macrolideo"] },
    { nome:"Claritromicina 500 mg", qtd:"14 comprimidos", pos:"Tomar 1 comprimido de 12 em 12 horas, por 7 dias.", cl:["macrolideo","claritromicina"] },
    { nome:"Metronidazol 400 mg", qtd:"21 comprimidos", pos:"Tomar 1 comprimido de 8 em 8 horas, por 7 dias. Não ingerir bebida alcoólica durante o tratamento e até 48 horas após.", cl:["nitroimidazol"] },
    { nome:"Doxiciclina 100 mg", qtd:"14 comprimidos", pos:"Tomar 1 comprimido de 12 em 12 horas, por 7 dias, com um copo de água, sem deitar logo após. Não tomar junto com leite, antiácidos, ferro ou cálcio.", cl:["tetraciclina"] },
    // Profilaxia antibiótica (AHA 2021)
    { nome:"Amoxicilina 500 mg (profilaxia)", qtd:"4 cápsulas", pos:"Tomar 4 cápsulas (2 g) em dose única, 1 hora antes do procedimento.", cl:["penicilina"] },
    { nome:"Cefalexina 500 mg (profilaxia)", qtd:"4 cápsulas", pos:"Tomar 4 cápsulas (2 g) em dose única, 1 hora antes do procedimento.", cl:["cefalosporina"] },
    { nome:"Azitromicina 500 mg (profilaxia)", qtd:"1 comprimido", pos:"Tomar 1 comprimido em dose única, 1 hora antes do procedimento.", cl:["macrolideo"] },
    { nome:"Doxiciclina 100 mg (profilaxia)", qtd:"1 comprimido", pos:"Tomar 1 comprimido em dose única, 1 hora antes do procedimento, com um copo de água.", cl:["tetraciclina"] },
    // Ansiolíticos (sedação mínima antes do procedimento)
    { nome:"Diazepam 5 mg", qtd:"2 comprimidos", pos:"Tomar 1 comprimido na noite anterior e 1 comprimido 1 hora antes do procedimento. Vir acompanhado e não dirigir no dia.", cl:["benzodiazepinico"], ctrl:"B" },
    { nome:"Midazolam 7,5 mg", qtd:"1 comprimido", pos:"Tomar 1 comprimido 30 minutos antes do procedimento. Vir acompanhado e não dirigir no dia.", cl:["benzodiazepinico"], ctrl:"B" },
    // Antifúngicos, antivirais e antissépticos
    { nome:"Nistatina 100.000 UI/mL (suspensão oral)", qtd:"1 frasco", pos:"Bochechar 5 mL por 1 minuto e engolir, 4 vezes ao dia, por 14 dias.", cl:["antifungico"] },
    { nome:"Miconazol 2% (gel oral)", qtd:"1 bisnaga", pos:"Aplicar 2,5 mL na boca, 4 vezes ao dia, após as refeições, por 7 dias. Manter na boca o máximo possível antes de engolir.", cl:["azol","miconazol"], via:"Uso tópico (bucal)" },
    { nome:"Fluconazol 100 mg", qtd:"8 cápsulas", pos:"Tomar 2 cápsulas no primeiro dia e depois 1 cápsula ao dia, por mais 6 dias.", cl:["azol","azolsist"] },
    { nome:"Aciclovir 5% (creme)", qtd:"1 bisnaga", pos:"Aplicar nos lábios 5 vezes ao dia, por 5 dias, desde os primeiros sintomas.", cl:["antiviral"], via:"Uso tópico" },
    { nome:"Aciclovir 400 mg", qtd:"25 comprimidos", pos:"Tomar 1 comprimido 5 vezes ao dia (de 4 em 4 horas, exceto à noite), por 5 dias.", cl:["antiviral","aciclovir_oral"] },
    { nome:"Digluconato de clorexidina 0,12% (solução)", qtd:"1 frasco", pos:"Bochechar 15 mL por 1 minuto, de 12 em 12 horas, por 7 dias. Não engolir. Começar no dia seguinte ao procedimento.", cl:["antisseptico"], via:"Uso tópico (bucal)" }
  ];
  const KITS = [
    { nome:"Pós-exodontia simples", itens:["Dipirona 500 mg","Digluconato de clorexidina 0,12% (solução)"],
      ori:"Morder a gaze por 30 minutos. Nas primeiras 24 horas não bochechar, não cuspir e não usar canudo. Alimentos frios e pastosos no primeiro dia. Compressa gelada no rosto por 15 minutos, várias vezes ao dia, nas primeiras 48 horas. Não fumar." },
    { nome:"Cirurgia com antibiótico", itens:["Amoxicilina 500 mg","Ibuprofeno 600 mg","Dipirona 500 mg","Digluconato de clorexidina 0,12% (solução)"],
      ori:"Tomar o antibiótico até o fim, mesmo que melhore antes. Compressa gelada nas primeiras 48 horas. Dieta fria e pastosa. Retornar em 7 dias para avaliação." },
    { nome:"Abscesso dentário", itens:["Amoxicilina 500 mg","Metronidazol 400 mg","Dipirona 500 mg"],
      ori:"Tomar os antibióticos até o fim. Não ingerir bebida alcoólica. Procurar atendimento se o inchaço aumentar, houver febre alta ou dificuldade para engolir ou respirar." },
    { nome:"Alérgico a penicilina", itens:["Clindamicina 300 mg","Dipirona 500 mg"], ori:"Tomar o antibiótico até o fim." },
    { nome:"Dor · gestante", itens:["Paracetamol 750 mg"], ori:"Evitar anti-inflamatórios durante a gestação. Em caso de dor persistente, retornar." },
    { nome:"Pulpite / dor de dente", itens:["Ibuprofeno 600 mg","Dipirona 500 mg"], ori:"Retornar para continuidade do tratamento." },
    { nome:"Candidíase oral", itens:["Nistatina 100.000 UI/mL (suspensão oral)"], ori:"Higienizar a prótese diariamente e deixá-la fora da boca à noite." },
    { nome:"Profilaxia antibiótica", itens:["Amoxicilina 500 mg (profilaxia)"], ori:"Tomar 1 hora antes do procedimento." },
    { nome:"Profilaxia · alérgico a penicilina", itens:["Azitromicina 500 mg (profilaxia)"], ori:"Tomar 1 hora antes do procedimento." }
  ];

  // Palavras-chave → classes (para alergias, medicamentos em uso e itens digitados). Várias classes separadas por espaço.
  const CLASSES_TEXTO = [
    [/penicil|amoxi|ampicil|benzetacil|fenoximetil|pen-?ve/i, "penicilina"], [/clavulan/i, "clavulanato"],
    [/cefal[eé]x|cefadrox|cefuro|ceftri|cefaz|cefaclor|cefalot|cefepim|ceftaz|cefalospor/i, "cefalosporina"],
    [/\baas\b|aspirin|acetilsalic|somalgin|ecasil|buferin/i, "aas"],
    [/\baines?\b|anti-?inflamat|ibupro|diclofen|nimesul|cetoprof|naprox|cetorolac|piroxic|meloxic|tenoxic|aceclof|celecox|etoricox|parecox/i, "aine"],
    [/nimesul/i, "nimesulida"], [/celecox|etoricox|parecox/i, "coxibe"],
    [/dipiron|metamizol|novalgin|anador|lisador/i, "dipirona"], [/paracetam|acetaminof|tylenol|tylex/i, "paracetamol"],
    [/code[ií]n|tylex/i, "opioide codeina"], [/tramad|tramal/i, "opioide tramadol"],
    [/morfin|oxicodon|metadon|fentan|tapentad|buprenorf|hidromorf|nalbuf|opioid/i, "opioide"],
    [/clindam/i, "lincosamida"], [/azitrom|macrol/i, "macrolideo"], [/claritrom|eritrom/i, "macrolideo claritromicina"],
    [/metronid|tinidaz|secnid/i, "nitroimidazol"], [/doxicic|tetracic|minocic|limecic/i, "tetraciclina"],
    [/clorexid/i, "antisseptico"], [/dexamet|predniso|betamet|hidrocortis|metilpredn|deflazac|cortic/i, "corticoide"],
    [/nistat/i, "antifungico"], [/miconaz/i, "azol miconazol"], [/fluconaz|itraconaz|cetoconaz|voriconaz|posaconaz/i, "azol azolsist"],
    [/aciclov|valaciclov|penciclov|fanciclov/i, "antiviral"],
    [/diazep|clonazep|alprazol|lorazep|bromazep|midazol|clobaz|cloxazol|flunitraz|nitrazep|rivotril|frontal|dormonid|benzodiaz/i, "benzodiazepinico"],
    // medicamentos de uso contínuo
    [/varfarin|marevan|coumadin|femprocum/i, "varfarina"],
    [/rivaroxab|xarelto|apixab|eliquis|dabigat|pradaxa|edoxab|lixiana|heparin|enoxapar|clexane/i, "doac"],
    [/clopidog|plavix|ticagrel|brilinta|prasugrel|cilostaz|ticlopid/i, "antiplaquetario"],
    [/enalapr|captopr|ramipr|lisinopr|perindopr|benazepr|fosinopr/i, "ieca antihipertensivo"],
    [/losartan|valsart|olmesart|candesart|irbesart|telmisart/i, "bra antihipertensivo"],
    [/hidroclorot|clortalid|furosem|indapam|espironol|bumetan|amilorid|diuret/i, "diuretico antihipertensivo"],
    [/espironol|amilorid|eplerenon/i, "poupador_k"],
    [/propranol|atenol|metoprol|carvedil|bisoprol|nebivol|sotalol/i, "antihipertensivo"],
    [/anlodip|amlodip|nifedip|felodip|lercanidip|verapam|diltiaz/i, "bcc antihipertensivo"],
    [/metildop|clonidin|hidralaz|minoxid|anti-?hipertens/i, "antihipertensivo"],
    [/metotrex/i, "metotrexato"], [/l[ií]tio|carbolit/i, "litio"],
    [/insulin|metform|glibencl|gliclaz|glimepir|glipiz|dapaglif|empaglif|sitaglip|vildaglip|linaglip|pioglit|semaglut|liraglut|dulaglut|antidiab/i, "antidiabetico"],
    [/glibencl|gliclaz|glimepir|glipiz/i, "sulfonilureia"],
    [/fluoxet|sertral|paroxet|citalop|fluvoxam|venlafax|duloxet|trazod|vortiox|amitript|nortript|imipram|clomipram|tranilcipr|moclobem/i, "serotoninergico"],
    [/carbamaz|oxcarbaz|fenito[ií]n|hidantal|fenobarb|gardenal|primidon/i, "indutor"],
    [/gabapent|pregabal/i, "gabapentinoide"],
    [/sinvast|atorvast|lovast/i, "estatina3a4"], [/digox/i, "digoxina"],
    [/ciclospor|tacrolim|sirolim|everolim/i, "imunossupressor"],
    [/amiodar|sotalol|quinidin|dronedar|haloperid|ondansetr|domperid|hidroxicloroq|cloroquin|metadon|quetiap|citalop/i, "qt"],
    [/colchic/i, "colchicina"], [/ergotam|ergot|cefaliv|cafergot/i, "ergot"],
    [/dissulfir|antabus/i, "dissulfiram"], [/teofil|aminofil/i, "teofilina"],
    [/ferros|\bferro\b|c[aá]lcio|anti[aá]cid|alum[ií]nio|magn[eé]sio|sucralf/i, "quelante"]
  ];
  const classesExatas = txt => [...new Set(CLASSES_TEXTO.filter(([re]) => re.test(txt || "")).flatMap(([, c]) => c.split(" ")))];
  // Nomes conhecidos, para reconhecer mesmo com erro de digitação
  const NOMES_CONHECIDOS = ["amoxicilina","ampicilina","penicilina","benzetacil","fenoximetilpenicilina","cefalexina","cefadroxila","ibuprofeno","diclofenaco",
    "nimesulida","cetoprofeno","naproxeno","cetorolaco","piroxicam","meloxicam","celecoxibe","etoricoxibe","dipirona","metamizol","paracetamol",
    "codeina","tramadol","morfina","clindamicina","azitromicina","eritromicina","claritromicina","metronidazol","tinidazol","doxiciclina","tetraciclina",
    "dexametasona","prednisona","betametasona","nistatina","miconazol","fluconazol","cetoconazol","itraconazol","aciclovir","valaciclovir",
    "diazepam","midazolam","clonazepam","alprazolam","lorazepam","bromazepam","aspirina","varfarina","marevan","rivaroxabana","apixabana",
    "dabigatrana","clopidogrel","losartana","enalapril","captopril","hidroclorotiazida","furosemida","espironolactona","propranolol","atenolol",
    "anlodipino","metotrexato","insulina","metformina","glibenclamida","gliclazida","fluoxetina","sertralina","paroxetina","citalopram",
    "escitalopram","venlafaxina","amitriptilina","carbamazepina","fenitoina","fenobarbital","gabapentina","pregabalina","sinvastatina",
    "atorvastatina","digoxina","ciclosporina","tacrolimo","amiodarona","colchicina","clorexidina"];
  const semAcento = t => (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  function distancia(a, b){
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // devolve o nome conhecido mais parecido com alguma palavra do texto (ou null)
  function nomeParecido(txt){
    let melhor = null;
    semAcento(txt).split(/[^a-z]+/).filter(p => p.length >= 5).forEach(p => NOMES_CONHECIDOS.forEach(n => {
      const lim = n.length >= 9 ? 2 : 1, dd = distancia(p, n);
      if (dd > 0 && dd <= lim && (!melhor || dd < melhor.d)) melhor = { n, d: dd };
    }));
    return melhor?.n || null;
  }
  const classesDe = txt => { const c = classesExatas(semAcento(txt)); if (c.length) return c;
    const p = nomeParecido(txt); return p ? classesExatas(p) : []; };
  const NOME_CLASSE = { aine:"anti-inflamatórios (AINEs)", aas:"AAS", penicilina:"penicilinas", cefalosporina:"cefalosporinas", dipirona:"dipirona",
    paracetamol:"paracetamol", lincosamida:"clindamicina", macrolideo:"macrolídeos", nitroimidazol:"metronidazol", corticoide:"corticoides",
    tetraciclina:"tetraciclinas", opioide:"opioides", codeina:"codeína", tramadol:"tramadol", benzodiazepinico:"benzodiazepínicos",
    azol:"antifúngicos azólicos", antifungico:"nistatina", antiviral:"aciclovir", antisseptico:"clorexidina", coxibe:"coxibes", clavulanato:"clavulanato" };

  // Opções para sugerir no lugar (só aparecem as que não geram alerta grave nem de alergia para este paciente)
  const ANALG = ["Paracetamol 750 mg","Dipirona 500 mg"];
  const ALT = {
    aine: ANALG, aas: ANALG, dipirona: ["Paracetamol 750 mg","Ibuprofeno 600 mg"], paracetamol: ["Dipirona 500 mg","Ibuprofeno 600 mg"],
    opioide: ["Dipirona 500 mg","Paracetamol 750 mg","Ibuprofeno 600 mg"], coxibe: ANALG, nimesulida: ["Ibuprofeno 600 mg", ...ANALG],
    penicilina: ["Azitromicina 500 mg","Clindamicina 300 mg","Cefalexina 500 mg"], clavulanato: ["Amoxicilina 500 mg","Clindamicina 300 mg"],
    cefalosporina: ["Azitromicina 500 mg","Clindamicina 300 mg"], lincosamida: ["Amoxicilina 500 mg","Azitromicina 500 mg","Cefalexina 500 mg"],
    macrolideo: ["Amoxicilina 500 mg","Cefalexina 500 mg","Clindamicina 300 mg"], claritromicina: ["Azitromicina 500 mg","Amoxicilina 500 mg","Cefalexina 500 mg"],
    nitroimidazol: ["Amoxicilina 875 mg + Clavulanato de potássio 125 mg","Clindamicina 300 mg"],
    tetraciclina: ["Amoxicilina 500 mg","Azitromicina 500 mg","Cefalexina 500 mg"], azol: ["Nistatina 100.000 UI/mL (suspensão oral)"]
  };
  const ALT_PROF = {
    penicilina: ["Cefalexina 500 mg (profilaxia)","Azitromicina 500 mg (profilaxia)","Doxiciclina 100 mg (profilaxia)"],
    cefalosporina: ["Azitromicina 500 mg (profilaxia)","Doxiciclina 100 mg (profilaxia)","Amoxicilina 500 mg (profilaxia)"],
    macrolideo: ["Amoxicilina 500 mg (profilaxia)","Cefalexina 500 mg (profilaxia)","Doxiciclina 100 mg (profilaxia)"],
    tetraciclina: ["Amoxicilina 500 mg (profilaxia)","Azitromicina 500 mg (profilaxia)","Cefalexina 500 mg (profilaxia)"]
  };
  const altDe = (it, c) => (/profilaxia/i.test(it.nome) && ALT_PROF[c]) || ALT[c] || [];

  // Verificação: alergias, condições, medicamentos em uso e a própria receita
  function verificarReceita(itens, ctx, semAlt){
    const al = [], add = (nivel, txt, it, alt, alergia) => { if (!al.some(a => a.txt === txt))
      al.push({ nivel, txt, de: it ? itens.indexOf(it) : -1, alt: alt || [], alergia: !!alergia }); };
    const alergiaCl = new Set(ctx.alergias.flatMap(a => classesDe(a.substancia)));
    const usoCl = new Set(ctx.meds.flatMap(m => classesDe(m.nome)));
    const probTxt = ctx.problemas.filter(p => p.situacao !== "Resolvido").map(p => p.descricao).join(" | ");
    const tem = re => re.test(probTxt);
    const anos = Number.isFinite(ctx.anos) ? ctx.anos : null;
    const idoso = anos !== null && anos >= 65, menor12 = anos !== null && anos < 12, menor8 = anos !== null && anos < 8;
    const gest = ctx.gestante || tem(/gestan|grávid|gravid/i);
    const lact = tem(/lacta|amament|aleitamento/i), renal = tem(/renal|rim\b|rins|nefro|di[aá]lis/i), hepat = tem(/hepat|fígado|figado|cirro/i);
    const alcool = tem(/alco[oó]l|etilis/i), resp = tem(/dpoc|enfisema|apneia|bronquite cr/i), miast = tem(/miastenia/i);
    const arrit = tem(/arritm|qt longo|fibrila|taquicardia/i), epil = tem(/epilep|convuls/i);
    const valido = it => it.nome.trim();
    const clsDe = it => it.cl?.length ? it.cl : classesDe(it.nome);
    const porClasse = {};
    itens.filter(valido).forEach(it => clsDe(it).forEach(c => (porClasse[c] = porClasse[c] || []).push(it.nome)));
    itens.forEach(it => {
      if (!valido(it)) return;
      const cls = clsDe(it), is = c => cls.includes(c), n = it.nome.split(" (")[0];
      const outrosRx = new Set(itens.filter(o => o !== it && valido(o)).flatMap(clsDe));
      const uso = c => usoCl.has(c) || outrosRx.has(c);   // em uso ou em outro item desta receita
      const A = (nivel, txt, alt, alergia) => add(nivel, txt, it, alt, alergia);
      // alergias
      cls.forEach(c => { if (alergiaCl.has(c)) A("alto", `${n}: paciente tem ALERGIA registrada a ${NOME_CLASSE[c] || c}.`, altDe(it, c), true); });
      if (is("cefalosporina") && alergiaCl.has("penicilina")) A("medio", `${n}: alergia a penicilina — possível reação cruzada com cefalosporinas. Evite se a reação foi grave (anafilaxia, inchaço, urticária).`, altDe(it, "cefalosporina"), true);
      if (is("aine") && alergiaCl.has("aas")) A("alto", `${n}: alergia a AAS — risco de reação cruzada com anti-inflamatórios.`, ALT.aine, true);
      if (is("aas") && alergiaCl.has("aine")) A("alto", `${n}: alergia a anti-inflamatórios — risco de reação com AAS.`, ALT.aine, true);
      // medicamentos controlados
      const med = MEDS.find(m => m.nome === it.nome), ctrl = med?.ctrl || (is("benzodiazepinico") ? "B" : (is("codeina") || is("tramadol")) ? "A" : null);
      if (ctrl === "A") A("info", `${n}: medicamento controlado (Portaria SVS/MS 344/98) — exige Receita de Controle Especial em 2 vias.`);
      if (ctrl === "B") A("info", `${n}: medicamento controlado (Portaria SVS/MS 344/98) — exige Notificação de Receita B (azul). Paciente deve vir acompanhado e não dirigir.`);

      // ANTI-INFLAMATÓRIOS (AINEs e coxibes) e AAS
      if (is("aine") || is("aas")){
        const alt = is("nimesulida") ? ALT.nimesulida : ALT.aine;
        if (uso("varfarina") || uso("doac")) A("alto", `${n} + anticoagulante em uso: aumenta o risco de sangramento.`, alt);
        if (uso("antiplaquetario") || (is("aine") && usoCl.has("aas"))) A("alto", `${n} + antiagregante em uso (AAS/clopidogrel): aumenta o risco de sangramento.`, alt);
        if (uso("serotoninergico")) A("medio", `${n} + antidepressivo em uso: aumenta o risco de sangramento digestivo.`, alt);
        if (usoCl.has("corticoide")) A("medio", `${n} + corticoide em uso contínuo: aumenta o risco de úlcera e sangramento digestivo.`, alt);
        if ((usoCl.has("ieca") || usoCl.has("bra")) && usoCl.has("diuretico")) A("alto", `${n} + anti-hipertensivo (enalapril/losartana) + diurético: combinação com risco de lesão renal aguda.`, alt);
        else if (usoCl.has("antihipertensivo")) A("medio", `${n} + anti-hipertensivo em uso: pode reduzir o controle da pressão e afetar os rins. Prefira o menor tempo possível.`, alt);
        if (usoCl.has("poupador_k")) A("medio", `${n} + espironolactona/amilorida: risco de potássio alto no sangue.`, alt);
        if (uso("metotrexato")) A("alto", `${n} + metotrexato: risco de toxicidade grave do metotrexato.`, alt);
        if (uso("litio")) A("alto", `${n} + lítio: pode elevar o lítio a níveis tóxicos.`, alt);
        if (uso("imunossupressor")) A("medio", `${n} + ciclosporina/tacrolimo: maior risco de lesão nos rins.`, alt);
        if (is("aine") && usoCl.has("aine")) A("medio", `${n}: paciente já usa outro anti-inflamatório.`, alt);
        if (tem(/dengue/i)) A("alto", `${n}: suspeita ou diagnóstico de dengue — anti-inflamatórios e AAS são contraindicados (risco de hemorragia).`, ANALG);
        if (gest) A("alto", `${n}: evitar anti-inflamatórios na gestação, principalmente no 3º trimestre. Prefira paracetamol.`, ["Paracetamol 750 mg"]);
        if (renal) A("alto", `${n}: paciente com doença renal — evitar anti-inflamatórios.`, alt);
        if (tem(/coagula|hemof|von willebrand|plaquetopen/i)) A("alto", `${n}: distúrbio de coagulação — evitar anti-inflamatórios.`, alt);
        if (tem(/[úu]lcera|hemorragia digest|sangramento digest/i)) A("alto", `${n}: histórico de úlcera ou sangramento digestivo — evitar anti-inflamatórios.`, alt);
        else if (tem(/gastrit/i)) A("medio", `${n}: paciente com gastrite — risco de piora; usar pelo menor tempo, após as refeições.`, alt);
        if (tem(/insufici[eê]ncia card|\bicc\b/i)) A("alto", `${n}: insuficiência cardíaca — anti-inflamatórios retêm líquido e podem descompensar.`, alt);
        if (tem(/infarto|\biam\b|\bavc\b|derrame|angina|coronar/i)) A(is("coxibe") ? "alto" : "medio", `${n}: doença cardiovascular (infarto/AVC/angina) — anti-inflamatórios aumentam o risco de novos eventos${is("coxibe") ? ", especialmente os coxibes" : ""}.`, alt);
        if (tem(/asma/i)) A("medio", `${n}: paciente asmático — anti-inflamatórios podem causar crise em pessoas sensíveis.`, alt);
        if (tem(/hipertens/i) && !usoCl.has("antihipertensivo")) A("medio", `${n}: paciente hipertenso — pode elevar a pressão; usar pelo menor tempo.`, alt);
        if (idoso) A("medio", `${n}: paciente idoso — maior risco de sangramento digestivo e lesão renal; menor dose pelo menor tempo.`, alt);
        if (is("nimesulida") && hepat) A("alto", `${n}: doença do fígado — nimesulida pode causar lesão hepática grave.`, ALT.nimesulida);
        if (is("nimesulida") && menor12) A("alto", `${n}: nimesulida é contraindicada para menores de 12 anos.`, ANALG);
        if (is("nimesulida") && lact) A("medio", `${n}: evitar nimesulida na amamentação.`, ["Ibuprofeno 600 mg","Paracetamol 750 mg"]);
      }
      // DIPIRONA
      if (is("dipirona")){
        if (tem(/agranulocit|neutropen|aplasia/i)) A("alto", `${n}: histórico de agranulocitose/neutropenia — evitar dipirona.`, ["Paracetamol 750 mg"]);
        if (gest) A("medio", `${n}: na gestação, evitar principalmente no 1º e no 3º trimestres.`, ["Paracetamol 750 mg"]);
        if (uso("metotrexato")) A("medio", `${n} + metotrexato: maior risco de alterações no sangue.`, ["Paracetamol 750 mg"]);
        if (uso("imunossupressor")) A("medio", `${n} + ciclosporina: pode reduzir o nível da ciclosporina.`, ["Paracetamol 750 mg"]);
      }
      // PARACETAMOL
      if (is("paracetamol")){
        if (hepat) A("medio", `${n}: doença do fígado — usar menor dose e por menos tempo.`, ["Dipirona 500 mg"]);
        if (alcool) A("medio", `${n}: uso abusivo de álcool aumenta o risco de lesão no fígado — não passar de 2 g por dia.`, ["Dipirona 500 mg"]);
        if (usoCl.has("varfarina")) A("info", `${n} + varfarina: uso regular por vários dias pode elevar o INR. Ainda é o analgésico preferido; orientar sobre sangramentos.`);
      }
      // OPIOIDES (codeína, tramadol)
      if (is("opioide")){
        const alt = ALT.opioide;
        if (uso("benzodiazepinico")) A("alto", `${n} + benzodiazepínico: risco de sedação profunda e parada respiratória.`, alt);
        if (usoCl.has("opioide")) A("alto", `${n}: paciente já usa outro opioide — risco de sedação profunda e parada respiratória.`, alt);
        if (usoCl.has("gabapentinoide")) A("medio", `${n} + gabapentina/pregabalina: soma sedação e risco respiratório.`, alt);
        if (menor12) A("alto", `${n}: contraindicado para menores de 12 anos (risco de depressão respiratória).`, alt);
        if (is("codeina") && lact) A("alto", `${n}: na amamentação, a codeína pode causar sedação grave no bebê.`, ["Paracetamol 750 mg","Ibuprofeno 600 mg"]);
        if (is("tramadol") && lact) A("medio", `${n}: passa para o leite — evitar na amamentação.`, ["Paracetamol 750 mg","Ibuprofeno 600 mg"]);
        if (gest) A("medio", `${n}: na gestação, usar só se indispensável e pelo menor tempo.`, ["Paracetamol 750 mg"]);
        if (resp) A("alto", `${n}: doença respiratória (DPOC/apneia) — risco de depressão respiratória.`, alt);
        if (alcool) A("alto", `${n}: uso de álcool soma sedação — risco de depressão respiratória.`, alt);
        if (idoso) A("medio", `${n}: paciente idoso — maior risco de sonolência, confusão e quedas.`, alt);
        if (is("tramadol")){
          if (uso("serotoninergico")) A("alto", `${n} + antidepressivo em uso: risco de síndrome serotoninérgica e convulsões.`, ["Dipirona 500 mg","Paracetamol 750 mg","Paracetamol 500 mg + Codeína 30 mg"]);
          if (epil) A("alto", `${n}: paciente com epilepsia — tramadol facilita convulsões.`, ["Dipirona 500 mg","Paracetamol 750 mg","Paracetamol 500 mg + Codeína 30 mg"]);
          if (usoCl.has("indutor")) A("medio", `${n} + carbamazepina/fenitoína: reduz o efeito do tramadol e aumenta o risco de convulsão.`, alt);
          if (usoCl.has("varfarina")) A("medio", `${n} + varfarina: pode elevar o INR; orientar sobre sangramentos.`, alt);
          if (renal || hepat) A("medio", `${n}: doença renal ou hepática — aumentar o intervalo entre as doses.`, alt);
        }
      }
      // BENZODIAZEPÍNICOS
      if (is("benzodiazepinico")){
        if (usoCl.has("opioide") || usoCl.has("gabapentinoide")) A("alto", `${n} + opioide/gabapentinoide em uso: risco de sedação profunda e parada respiratória.`);
        if (usoCl.has("benzodiazepinico")) A("medio", `${n}: paciente já usa benzodiazepínico — soma sedação.`);
        if (uso("claritromicina") || uso("azolsist")) A("medio", `${n} + claritromicina/fluconazol: aumentam o efeito sedativo (principalmente do midazolam).`);
        if (gest) A("alto", `${n}: evitar benzodiazepínicos na gestação.`);
        if (lact) A("medio", `${n}: passa para o leite — pode sedar o bebê.`);
        if (resp) A("alto", `${n}: doença respiratória (DPOC/apneia) — risco de depressão respiratória.`);
        if (miast) A("alto", `${n}: miastenia gravis — benzodiazepínicos podem piorar a fraqueza muscular.`);
        if (alcool) A("alto", `${n}: uso de álcool soma sedação.`);
        if (idoso) A("medio", `${n}: paciente idoso — maior risco de confusão e quedas; preferir a menor dose.`);
        if (hepat) A("medio", `${n}: doença do fígado — efeito mais forte e prolongado.`);
      }
      // CORTICOIDES
      if (is("corticoide") && (usoCl.has("antidiabetico") || tem(/diabet/i))) A("medio", `${n}: corticoide pode elevar a glicemia em paciente diabético.`);
      // PENICILINAS
      if (is("penicilina")){
        if (usoCl.has("varfarina")) A("medio", `${n} + varfarina: pode aumentar o efeito anticoagulante; orientar sobre sangramentos.`);
        if (usoCl.has("metotrexato")) A("alto", `${n} + metotrexato: risco de toxicidade do metotrexato.`, altDe(it, "penicilina"));
        if (is("clavulanato") && hepat) A("medio", `${n}: doença do fígado — o clavulanato pode causar lesão hepática; prefira amoxicilina isolada.`, ALT.clavulanato);
      }
      // CLINDAMICINA
      if (is("lincosamida") && tem(/colite|crohn|retocolite/i)) A("medio", `${n}: histórico de colite — clindamicina tem maior risco de colite por C. difficile.`, ALT.lincosamida);
      // MACROLÍDEOS
      if (is("macrolideo")){
        const alt = is("claritromicina") ? ALT.claritromicina : altDe(it, "macrolideo");
        if (usoCl.has("qt") || arrit) A("alto", `${n}: ${arrit ? "paciente com arritmia" : "paciente usa medicamento que altera o ritmo cardíaco (QT)"} — macrolídeos podem prolongar o QT.`, alt);
        if (usoCl.has("varfarina")) A("medio", `${n} + varfarina: pode aumentar o efeito anticoagulante; orientar sobre sangramentos.`, alt);
        if (usoCl.has("digoxina")) A("medio", `${n} + digoxina: pode elevar a digoxina a níveis tóxicos.`, alt);
        if (miast) A("medio", `${n}: miastenia gravis — macrolídeos podem piorar a fraqueza muscular.`, alt);
      }
      if (is("claritromicina")){
        const alt = ALT.claritromicina;
        if (usoCl.has("estatina3a4")) A("alto", `${n} + sinvastatina/atorvastatina: risco de lesão muscular grave (rabdomiólise).`, alt);
        if (usoCl.has("colchicina")) A("alto", `${n} + colchicina: risco de intoxicação grave por colchicina.`, alt);
        if (usoCl.has("ergot")) A("alto", `${n} + derivado do ergot: risco de isquemia grave.`, alt);
        if (usoCl.has("imunossupressor")) A("alto", `${n} + ciclosporina/tacrolimo: eleva muito o nível do imunossupressor.`, alt);
        if (usoCl.has("doac")) A("medio", `${n} + anticoagulante (rivaroxabana/apixabana): aumenta o risco de sangramento.`, alt);
        if (usoCl.has("indutor")) A("medio", `${n} + carbamazepina: pode elevar a carbamazepina a níveis tóxicos.`, alt);
        if (usoCl.has("sulfonilureia")) A("medio", `${n} + glibenclamida/gliclazida: risco de hipoglicemia.`, alt);
        if (usoCl.has("teofilina")) A("medio", `${n} + teofilina: pode elevar a teofilina a níveis tóxicos.`, alt);
        if (usoCl.has("bcc")) A("medio", `${n} + anlodipino/nifedipino/verapamil: risco de queda de pressão.`, alt);
        if (gest) A("medio", `${n}: evitar claritromicina na gestação.`, ["Amoxicilina 500 mg","Azitromicina 500 mg","Cefalexina 500 mg"]);
      }
      // METRONIDAZOL
      if (is("nitroimidazol")){
        const alt = ALT.nitroimidazol;
        if (usoCl.has("varfarina")) A("alto", `${n} + varfarina: aumenta muito o efeito anticoagulante (risco de sangramento).`, alt);
        if (usoCl.has("litio")) A("alto", `${n} + lítio: pode elevar o lítio a níveis tóxicos.`, alt);
        if (usoCl.has("dissulfiram")) A("alto", `${n} + dissulfiram: risco de confusão mental e psicose.`, alt);
        if (alcool) A("alto", `${n}: uso de álcool — reação grave (vômitos, taquicardia) se beber durante o tratamento.`, alt);
        if (gest) A("medio", `${n}: na gestação, evitar principalmente no 1º trimestre.`, alt);
        if (lact) A("medio", `${n}: passa para o leite — avaliar a necessidade na amamentação.`, alt);
        A("info", `${n}: orientar a não ingerir bebida alcoólica durante e até 48 h após o uso.`);
      }
      // DOXICICLINA
      if (is("tetraciclina")){
        const alt = altDe(it, "tetraciclina");
        if (gest) A("alto", `${n}: contraindicada na gestação (afeta dentes e ossos do bebê).`, alt);
        if (menor8) A("alto", `${n}: contraindicada para menores de 8 anos (mancha os dentes em formação).`, alt);
        if (lact) A("medio", `${n}: evitar uso prolongado na amamentação.`, alt);
        if (usoCl.has("quelante")) A("medio", `${n} + ferro/cálcio/antiácido: reduz a absorção — tomar com 2 a 3 horas de intervalo.`);
        if (usoCl.has("varfarina")) A("medio", `${n} + varfarina: pode aumentar o efeito anticoagulante.`, alt);
        if (usoCl.has("indutor")) A("info", `${n} + carbamazepina/fenitoína: pode reduzir o efeito da doxiciclina.`);
      }
      // ANTIFÚNGICOS AZÓLICOS
      if (is("azolsist") || is("miconazol")){
        const alt = ALT.azol;
        if (usoCl.has("varfarina")) A("alto", `${n} + varfarina: aumenta muito o INR (risco de sangramento)${is("miconazol") ? " — vale também para o gel oral" : ""}.`, alt);
        if (usoCl.has("sulfonilureia")) A("medio", `${n} + glibenclamida/gliclazida: risco de hipoglicemia.`, alt);
      }
      if (is("azolsist")){
        const alt = ALT.azol;
        if (usoCl.has("qt") || arrit) A("alto", `${n}: risco de arritmia (prolonga o QT) ${arrit ? "em paciente com arritmia" : "com o medicamento em uso"}.`, alt);
        if (usoCl.has("estatina3a4")) A("medio", `${n} + sinvastatina/atorvastatina: maior risco de dor e lesão muscular.`, alt);
        if (usoCl.has("imunossupressor")) A("alto", `${n} + ciclosporina/tacrolimo: eleva o nível do imunossupressor.`, alt);
        if (usoCl.has("indutor")) A("medio", `${n} + fenitoína/carbamazepina: eleva o nível do anticonvulsivante.`, alt);
        if (gest) A("medio", `${n}: evitar fluconazol na gestação.`, alt);
        if (hepat) A("medio", `${n}: doença do fígado — risco de piora hepática.`, alt);
      }
      // ACICLOVIR ORAL
      if (is("aciclovir_oral") && renal) A("medio", `${n}: doença renal — reduzir a dose e manter boa hidratação.`, ["Aciclovir 5% (creme)"]);
    });
    itens.forEach(it => {
      if (!valido(it) || it.cl?.length) return;
      const exatas = classesExatas(semAcento(it.nome)), p = nomeParecido(it.nome);
      if (!exatas.length && p) add("medio", `"${it.nome}": você quis dizer ${p}? Confira a grafia — os alertas foram verificados como se fosse ${p}.`);
      else if (!exatas.length) add("medio", `"${it.nome}": não reconheci este medicamento, então não consigo verificar alergias e interações dele. Confira o nome.`);
    });
    if ((porClasse.aine || []).length > 1) add("medio", `Dois anti-inflamatórios na mesma receita (${porClasse.aine.join(", ")}).`);
    if ((porClasse.paracetamol || []).length > 1) add("medio", `Dois medicamentos com paracetamol na mesma receita (${porClasse.paracetamol.join(", ")}) — somar as doses: no máximo 4 g por dia.`);
    if ((porClasse.opioide || []).length > 1) add("alto", `Dois opioides na mesma receita (${porClasse.opioide.join(", ")}).`);
    if ((porClasse.benzodiazepinico || []).length > 1) add("medio", `Dois benzodiazepínicos na mesma receita (${porClasse.benzodiazepinico.join(", ")}).`);
    // Filtra as opções: só as que existem na lista, não estão na receita e não geram alerta grave/de alergia neste paciente
    if (!semAlt) al.forEach(a => {
      if (a.de < 0 || !a.alt.length) return;
      a.alt = a.alt.filter(nome => {
        const m = MEDS.find(x => x.nome === nome);
        if (!m || itens.some(i => i.nome === nome)) return false;
        const teste = itens.map((x, j) => j === a.de ? { nome: m.nome, cl: m.cl } : x);
        return !verificarReceita(teste, ctx, true).some(b => b.de === a.de && (b.nivel === "alto" || b.alergia));
      }).slice(0, 3);
    });
    const ordem = { alto:0, medio:1, info:2 };
    return al.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
  }

  async function carregarReceitas(at, cidadaoId){
    const box = $("at_rx_lista"); if (!box) return;
    const { data, error } = await sb.from("prescricoes").select("*").eq("atendimento_id", at.id).order("criado_em");
    if (error){ box.innerHTML = `<div class="nada">Erro: ${esc(error.message)}</div>`; return; }
    box.innerHTML = data.length ? data.map(r => `<div class="linha"><div class="grow"><b>Receita · ${r.itens.length} item(ns)</b>
        <small>${r.itens.map(i => esc(i.nome)).join(" · ")}</small></div>
        <button class="sec mini" data-imp="${r.id}">Imprimir</button></div>`).join("")
      : '<div class="nada">Nenhuma receita neste atendimento.</div>';
    box.querySelectorAll("[data-imp]").forEach(b => b.onclick = () => imprimirReceita(data.find(r => r.id === b.dataset.imp)));
  }

  function novaReceita(at, cidadao, ctx, aoSalvar){
    let itens = [];
    const nasc = new Date(String(cidadao.data_nascimento || "").slice(0, 10) + "T12:00");
    const anosRx = isNaN(nasc) ? null : Math.floor((Date.now() - nasc) / 31557600000);
    abrirModal(`<h3>Nova receita</h3><div class="sub">${esc(nomeCid(cidadao))} · ${esc(idade(cidadao.data_nascimento))} ·
        <b>modelos para adulto — revise dose e duração antes de emitir</b></div>
      <div style="display:grid;grid-template-columns:260px 1fr;gap:16px;margin-top:12px;align-items:start">
        <div>
          <label style="margin-top:0">Receitas prontas</label>
          <div class="rapidos" style="margin-top:4px">${KITS.map((k,i) => `<button type="button" data-kit="${i}">${esc(k.nome)}</button>`).join("")}</div>
          <label>Medicamentos</label>
          <input id="rx_busca" placeholder="Filtrar..." style="margin-bottom:6px">
          <div id="rx_meds" style="max-height:300px;overflow-y:auto;border:1px solid var(--borda);border-radius:8px"></div>
        </div>
        <div>
          <div id="rx_alertas"></div>
          <div id="rx_itens"></div>
          <button type="button" class="sec mini" id="rx_livre" style="margin-top:8px">+ Medicamento fora da lista</button>
          <label>Orientações ao paciente</label>
          <textarea id="rx_ori" rows="3"></textarea>
          <div id="rx_msg" class="msg"></div>
          <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button>
            <button class="verde" id="rx_salvar">Emitir receita</button></div>
        </div>
      </div>`);
    $("modal").style.maxWidth = "1000px";

    const listaMeds = filtro => {
      const f = (filtro || "").toLowerCase();
      $("rx_meds").innerHTML = MEDS.filter(m => m.nome.toLowerCase().includes(f)).map(m =>
        `<div class="item" style="padding:7px 10px;font-size:13px" data-med="${esc(m.nome)}">${esc(m.nome)}</div>`).join("") || '<div class="nada" style="padding:8px">Nada encontrado.</div>';
      $("rx_meds").querySelectorAll("[data-med]").forEach(d => d.onclick = () => adicionar(MEDS.find(m => m.nome === d.dataset.med)));
    };
    const novoItem = m => ({ nome: m.nome, quantidade: m.qtd || "", posologia: m.pos || "", via: m.via || "Uso oral", cl: m.cl || null });
    const adicionar = m => {
      if (itens.some(i => i.nome === m.nome)) return;
      itens.push(novoItem(m));
      desenhar();
    };
    const desenhar = () => {
      $("rx_itens").innerHTML = itens.length ? itens.map((it, i) => `
        <div class="bloco" style="margin-top:8px;padding:10px 12px">
          <div style="display:flex;gap:8px;align-items:center"><b style="flex:1">${i+1}. <input data-i="${i}" data-k="nome" value="${esc(it.nome)}" style="width:calc(100% - 20px);font-weight:700;border:0;padding:2px 4px"></b>
            <button type="button" class="x" data-rm="${i}" title="Remover" style="background:none;color:var(--suave);font-size:16.5px;padding:2px 8px">×</button></div>
          <div class="grade" style="grid-template-columns:1fr 1fr">
            <div><label style="margin-top:4px">Quantidade</label><input data-i="${i}" data-k="quantidade" value="${esc(it.quantidade)}"></div>
            <div><label style="margin-top:4px">Via</label><input data-i="${i}" data-k="via" value="${esc(it.via)}"></div></div>
          <label style="margin-top:6px">Como usar</label><textarea data-i="${i}" data-k="posologia" rows="2">${esc(it.posologia)}</textarea>
        </div>`).join("") : '<div class="nada" style="padding:20px 0">Escolha uma receita pronta ou os medicamentos ao lado.</div>';
      $("rx_itens").querySelectorAll("[data-k]").forEach(el => el.oninput = () => {
        itens[el.dataset.i][el.dataset.k] = el.value;
        if (el.dataset.k === "nome"){ itens[el.dataset.i].cl = null; alertas(); } });
      $("rx_itens").querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { itens.splice(+b.dataset.rm, 1); desenhar(); });
      alertas();
    };
    let ultimos = [];
    const alertas = () => {
      ultimos = verificarReceita(itens, { ...ctx(), anos: anosRx });
      const cor = { alto:["#fdecea","#b3261e","⚠"], medio:["#fff4e0","#9a5b00","●"], info:["var(--salvia)","#2E5E66","ℹ"] };
      $("rx_alertas").innerHTML = ultimos.map(a => `<div style="background:${cor[a.nivel][0]};color:${cor[a.nivel][1]};border-radius:8px;padding:8px 12px;margin-bottom:6px;font-size:13px;font-weight:${a.nivel === "alto" ? 700 : 500}">${cor[a.nivel][2]} ${esc(a.txt)}`
        + (a.alt.length ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:7px;font-weight:500"><span style="font-size:12px">Trocar por:</span>`
          + a.alt.map(nm => `<button type="button" class="sec mini" data-troca="${a.de}" data-por="${esc(nm)}">${esc(nm)}</button>`).join("") + `</div>` : "")
        + `</div>`).join("")
        + (ultimos.some(a => a.nivel === "alto") ? `<label class="chk" style="color:#b3261e;font-weight:600"><input type="checkbox" id="rx_ciente"> Li os alertas em vermelho e decidi manter a prescrição</label>` : "")
        + (itens.length && !ultimos.length ? '<div style="background:#e8f6ee;color:#1e7a46;border-radius:8px;padding:8px 12px;margin-bottom:6px;font-size:13px">✓ Nenhum alerta encontrado com os dados do prontuário.</div>' : "");
      $("rx_alertas").querySelectorAll("[data-troca]").forEach(b => b.onclick = () => {
        const m = MEDS.find(x => x.nome === b.dataset.por), i = +b.dataset.troca;
        if (m && itens[i]){ itens[i] = novoItem(m); desenhar(); } });
    };

    $("rx_busca").oninput = e => listaMeds(e.target.value);
    $("modal").querySelectorAll("[data-kit]").forEach(b => b.onclick = () => {
      const k = KITS[b.dataset.kit];
      k.itens.forEach(n => adicionar(MEDS.find(m => m.nome === n)));
      const o = $("rx_ori"); if (!o.value.includes(k.ori)) o.value = (o.value.trim() ? o.value.trim() + "\n" : "") + k.ori;
    });
    $("rx_livre").onclick = () => { itens.push({ nome: "", quantidade: "", posologia: "", via: "Uso oral", cl: null }); desenhar();
      const ins = $("rx_itens").querySelectorAll('[data-k="nome"]'); ins[ins.length-1].focus(); };
    $("rx_salvar").onclick = async () => {
      const m = t => { $("rx_msg").className = "msg erro"; $("rx_msg").textContent = t; };
      itens = itens.filter(i => i.nome.trim());
      if (!itens.length) return m("Adicione pelo menos um medicamento.");
      if (itens.some(i => !i.posologia.trim())) return m("Preencha o \"Como usar\" de todos os medicamentos.");
      if (ultimos.some(a => a.nivel === "alto") && !$("rx_ciente")?.checked) return m("Há alertas em vermelho. Revise e marque que decidiu manter.");
      $("rx_salvar").disabled = true;
      const { data, error } = await sb.from("prescricoes").insert({
        unidade_id: unidade.id, cidadao_id: at.cidadao_id, atendimento_id: at.id,
        itens: itens.map(({ nome, quantidade, posologia, via }) => ({ nome, quantidade, posologia, via })),
        orientacoes: $("rx_ori").value.trim() || null, alertas_vistos: ultimos.map(({ nivel, txt }) => ({ nivel, txt })) }).select().single();
      if (error){ $("rx_salvar").disabled = false; return m("Erro: " + error.message); }
      fecharModal(); aoSalvar ? aoSalvar() : carregarReceitas(at, at.cidadao_id); imprimirReceita(data);
    };
    listaMeds(""); desenhar();
  }

  async function imprimirReceita(r){
    const [{ data: prof }, { data: cid }] = await Promise.all([
      sb.from("profissionais").select("nome, conselho, registro_conselho, uf_conselho").eq("id", r.profissional_id).maybeSingle(),
      sb.from("cidadaos").select("nome, nome_social, cpf, cns, data_nascimento, logradouro, numero, bairro, municipio, uf").eq("id", r.cidadao_id).single()
    ]);
    const vias = [...new Set(r.itens.map(i => i.via || "Uso oral"))];
    const end = cid ? [cid.logradouro, cid.numero, cid.bairro, cid.municipio, cid.uf].filter(Boolean).join(", ") : "";
    const w = window.open("", "_blank", "width=820,height=1000");
    if (!w){ alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site."); return; }
    const bc = barraCabecalho("omni_rx_id", !!prof?.nome);
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Receita</title>${estiloImpressao(CSS_IMP_RECEITA)}
</head><body data-id="${bc.id}">${bc.html}
      ${cabDoc(prof, new Date(r.criado_em).toLocaleDateString("pt-BR"))}
      <h1>RECEITUÁRIO</h1>
      <div class="pac"><b>Paciente:</b> ${esc(cid ? nomeCid(cid) : "")}<br>
        ${cid?.data_nascimento ? `<b>Nascimento:</b> ${dataBR(cid.data_nascimento)} (${esc(idade(cid.data_nascimento))})` : ""}
        ${cid?.cns ? ` · <b>CNS:</b> ${esc(cid.cns)}` : cid?.cpf ? ` · <b>CPF:</b> ${esc(fmtCPF(cid.cpf))}` : ""}
        ${end ? `<br><b>Endereço:</b> ${esc(end)}` : ""}</div>
      ${vias.map(v => `<div class="via">${esc(v)}</div>` + r.itens.map((it, i) => ({ it, i })).filter(x => (x.it.via || "Uso oral") === v).map(({ it, i }) =>
        `<div class="it"><div class="l1"><span>${i+1}.</span><span>${esc(it.nome)}</span><span>${esc(it.quantidade || "")}</span></div>
         <div class="pos">${esc(it.posologia)}</div></div>`).join("")).join("")}
      ${r.orientacoes ? `<div class="ori"><b>Orientações:</b>\n${esc(r.orientacoes)}</div>` : ""}
      <div class="ass"><div></div>${esc(prof?.nome || "")}<br>${regProf(prof) || "CRO: ____________"}</div>
      ${bc.fim}</body></html>`);
    w.document.close();
  }

  // ================= EXAMES, ATESTADOS E ENCAMINHAMENTOS =================
  const EXAMES = {
    "Imagem": ["Radiografia periapical","Radiografia interproximal (bite-wing)","Radiografia oclusal","Radiografia panorâmica",
      "Tomografia computadorizada de feixe cônico","Telerradiografia lateral"],
    "Laboratório": ["Hemograma completo","Coagulograma (TP/INR e TTPa)","Contagem de plaquetas","Glicemia de jejum",
      "Hemoglobina glicada (HbA1c)","Ureia e creatinina","TGO e TGP","Sorologia para HIV","HBsAg e anti-HCV","VDRL","Beta-hCG"],
    "Anatomopatológico": ["Exame anatomopatológico (biópsia)"]
  };
  const DESTINOS = {
    "CEO / especialidade odontológica": ["Endodontia","Periodontia","Cirurgia oral menor / bucomaxilofacial","Estomatologia (lesões bucais)",
      "Prótese dentária","Pacientes com necessidades especiais","Ortodontia","Odontopediatria"],
    "Outros serviços": ["Médico da equipe (clínico geral)","Cardiologia","Endocrinologia","Hematologia","Fonoaudiologia","Pronto-socorro / urgência hospitalar"]
  };
  const MOTIVOS_ENC = ["Tratamento endodôntico — dente ","Doença periodontal avançada","Exodontia de terceiro molar incluso / semi-incluso",
    "Lesão em mucosa a esclarecer — suspeita de malignidade","Confecção de prótese","Paciente não colaborador / necessidade de sedação",
    "Avaliação de risco antes de procedimento odontológico","Controle glicêmico antes de cirurgia","Controle da pressão arterial antes de procedimento",
    "Infecção odontogênica com sinais de disseminação"];

  async function carregarDocumentos(at){
    const box = $("at_docs_lista"); if (!box) return;
    const { data, error } = await sb.from("documentos_clinicos").select("*").eq("atendimento_id", at.id).order("criado_em");
    if (error){ box.innerHTML = `<div class="nada">Erro: ${esc(error.message)}</div>`; return; }
    const resumo = d => d.tipo === "Exame" ? d.dados.itens.join(" · ")
      : d.tipo === "Atestado" ? `${d.dados.modelo}${d.dados.dias ? " · " + d.dados.dias + " dia(s)" : ""}`
      : `${d.dados.destino} · ${d.dados.prioridade}`;
    box.innerHTML = data.length ? data.map(d => `<div class="linha"><div class="grow"><b>${esc(d.tipo)}</b><small>${esc(resumo(d))}</small></div>
        <button class="sec mini" data-doc="${d.id}">Imprimir</button></div>`).join("")
      : '<div class="nada">Nenhum documento neste atendimento.</div>';
    box.querySelectorAll("[data-doc]").forEach(b => b.onclick = () => imprimirDocumento(data.find(d => d.id === b.dataset.doc)));
  }

  async function emitirDocumento(at, tipo, dados, msgEl){
    const { data, error } = await sb.from("documentos_clinicos").insert({
      unidade_id: unidade.id, cidadao_id: at.cidadao_id, atendimento_id: at.id, tipo, dados }).select().single();
    if (error){ msgEl.className = "msg erro"; msgEl.textContent = "Erro: " + error.message; return false; }
    fecharModal(); carregarDocumentos(at); imprimirDocumento(data); return true;
  }

  // ---- Pedido de exames ----
  function novoExame(at, cidadao){
    let sel = [];
    abrirModal(`<h3>Solicitação de exames</h3><div class="sub">${esc(nomeCid(cidadao))}</div>
      ${Object.entries(EXAMES).map(([g, l]) => `<label>${g}</label><div class="rapidos">${l.map(e => `<button type="button" data-ex="${esc(e)}">${esc(e)}</button>`).join("")}</div>`).join("")}
      <label>Outro exame</label><div style="display:flex;gap:6px"><input id="ex_outro" placeholder="Digite e clique em Adicionar"><button type="button" class="sec" id="ex_add">Adicionar</button></div>
      <label>Dente(s) / região (para radiografias)</label><input id="ex_dentes" placeholder="Ex.: 36 e 37">
      <label class="obrig">Indicação clínica</label><textarea id="ex_ind" rows="2" placeholder="Por que está pedindo o exame">${esc(at.avaliacao || "")}</textarea>
      <label class="chk"><input type="checkbox" id="ex_urg"> Urgente</label>
      <div id="ex_sel" class="nada" style="margin-top:8px"></div>
      <div id="ex_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button class="verde" id="ex_ok">Emitir pedido</button></div>`, true);
    const mostra = () => { $("ex_sel").innerHTML = sel.length ? "<b>Selecionados:</b> " + sel.map(esc).join(" · ") : "Nenhum exame selecionado.";
      $("modal").querySelectorAll("[data-ex]").forEach(b => b.classList.toggle("on", sel.includes(b.dataset.ex))); };
    $("modal").querySelectorAll("[data-ex]").forEach(b => b.onclick = () => {
      sel = sel.includes(b.dataset.ex) ? sel.filter(x => x !== b.dataset.ex) : [...sel, b.dataset.ex]; mostra(); });
    $("ex_add").onclick = () => { const v = $("ex_outro").value.trim(); if (v && !sel.includes(v)) sel.push(v); $("ex_outro").value = ""; mostra(); };
    mostra();
    $("ex_ok").onclick = () => {
      const m = t => { $("ex_msg").className = "msg erro"; $("ex_msg").textContent = t; };
      if (!sel.length) return m("Escolha pelo menos um exame.");
      if (!$("ex_ind").value.trim()) return m("Escreva a indicação clínica.");
      $("ex_ok").disabled = true;
      emitirDocumento(at, "Exame", { itens: sel, dentes: $("ex_dentes").value.trim() || null,
        indicacao: $("ex_ind").value.trim(), urgente: $("ex_urg").checked }, $("ex_msg")).then(ok => { if (!ok) $("ex_ok").disabled = false; });
    };
  }

  // ---- Atestado ----
  function novoAtestado(at, cidadao){
    const agora = new Date(), hm = d => d.toTimeString().slice(0,5);
    const ini = at.inicio ? new Date(at.inicio) : agora;
    abrirModal(`<h3>Atestado</h3><div class="sub">${esc(nomeCid(cidadao))}</div>
      <label>Modelo</label><div class="seg" id="at_mod">
        <button data-m="Comparecimento" class="on">Comparecimento</button><button data-m="Afastamento">Afastamento</button><button data-m="Acompanhante">Acompanhante</button></div>
      <div class="grade">
        <div><label>Data</label><input type="date" id="ate_data" value="${hojeISO()}"></div>
        <div class="so-comp"><label>Das</label><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" id="ate_h1" value="${hm(ini)}"></div>
        <div class="so-comp"><label>Às</label><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" id="ate_h2" value="${hm(agora)}"></div>
        <div class="so-afast" style="display:none"><label class="obrig">Dias de afastamento</label><input type="number" id="ate_dias" min="1" max="30" value="1"></div>
      </div>
      <div class="so-acomp" style="display:none"><label class="obrig">Nome do acompanhante</label><input id="ate_acomp"></div>
      <label class="chk"><input type="checkbox" id="ate_cidok"> O paciente autorizou incluir o diagnóstico (CID) no atestado</label>
      <div id="ate_cidbox" style="display:none"><label>CID</label><input id="ate_cid" placeholder="Ex.: K04.7"></div>
      <label>Prévia do texto</label><div id="ate_prev" class="bloco" style="background:#F6F9F9;font-size:13px;line-height:1.6"></div>
      <div id="ate_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button class="verde" id="ate_ok">Emitir atestado</button></div>`, true);
    ligarHora30($("ate_h1")); ligarHora30($("ate_h2"));
    let modelo = "Comparecimento";
    const doc = () => [cidadao.cpf ? "CPF " + fmtCPF(cidadao.cpf) : "", cidadao.cns ? "CNS " + cidadao.cns : ""].filter(Boolean).join(", ");
    const texto = () => {
      const nome = nomeCid(cidadao), d = dataBR($("ate_data").value), id = doc() ? `, ${doc()},` : "";
      const cid = $("ate_cidok").checked && $("ate_cid").value.trim() ? ` CID: ${$("ate_cid").value.trim()}.` : "";
      if (modelo === "Comparecimento") return `Atesto, para os devidos fins, que ${nome}${id} esteve sob atendimento odontológico nesta unidade no dia ${d}, no período das ${$("ate_h1").value} às ${$("ate_h2").value}.${cid}`;
      if (modelo === "Afastamento"){ const n = +$("ate_dias").value || 1;
        return `Atesto, para os devidos fins, que ${nome}${id} foi atendido(a) nesta unidade no dia ${d} e necessita de ${n} (${["","um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","catorze","quinze"][n] || n}) dia${n > 1 ? "s" : ""} de afastamento de suas atividades a partir desta data, por motivo de tratamento odontológico.${cid}`; }
      return `Atesto, para os devidos fins, que ${$("ate_acomp").value.trim() || "________"} esteve nesta unidade no dia ${d}, no período das ${$("ate_h1").value} às ${$("ate_h2").value}, acompanhando ${nome} em atendimento odontológico.`;
    };
    const atualiza = () => {
      $("modal").querySelectorAll(".so-comp").forEach(e => e.style.display = modelo !== "Afastamento" ? "" : "none");
      $("modal").querySelector(".so-afast").style.display = modelo === "Afastamento" ? "" : "none";
      $("modal").querySelector(".so-acomp").style.display = modelo === "Acompanhante" ? "" : "none";
      $("ate_cidbox").style.display = $("ate_cidok").checked ? "" : "none";
      $("ate_prev").textContent = texto();
    };
    $("at_mod").querySelectorAll("button").forEach(b => b.onclick = () => { modelo = b.dataset.m;
      $("at_mod").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); atualiza(); });
    $("modal").querySelectorAll("input").forEach(i => i.addEventListener("input", atualiza));
    $("ate_cidok").onchange = atualiza;
    atualiza();
    $("ate_ok").onclick = () => {
      const m = t => { $("ate_msg").className = "msg erro"; $("ate_msg").textContent = t; };
      if (modelo === "Acompanhante" && !$("ate_acomp").value.trim()) return m("Informe o nome do acompanhante.");
      if (modelo === "Afastamento" && !(+$("ate_dias").value >= 1)) return m("Informe os dias de afastamento.");
      $("ate_ok").disabled = true;
      emitirDocumento(at, "Atestado", { modelo, data: $("ate_data").value, dias: modelo === "Afastamento" ? +$("ate_dias").value : null,
        cid: $("ate_cidok").checked ? $("ate_cid").value.trim() || null : null, texto: texto() }, $("ate_msg"))
        .then(ok => { if (!ok) $("ate_ok").disabled = false; });
    };
  }

  // ---- Encaminhamento ----
  function novoEncaminhamento(at, cidadao, ctx){
    const c = ctx();
    const resumo = [
      at.avaliacao ? "Avaliação: " + at.avaliacao : "", at.plano ? "Conduta até aqui: " + at.plano : "",
      c.alergias.length ? "Alergias: " + c.alergias.map(a => a.substancia).join(", ") : "Sem alergias registradas",
      c.problemas.filter(p => p.situacao === "Ativo").length ? "Condições: " + c.problemas.filter(p => p.situacao === "Ativo").map(p => p.descricao).join(", ") : "",
      c.meds.length ? "Medicamentos em uso: " + c.meds.map(m => m.nome).join(", ") : ""
    ].filter(Boolean).join("\n");
    abrirModal(`<h3>Encaminhamento</h3><div class="sub">${esc(nomeCid(cidadao))} · ${esc(idade(cidadao.data_nascimento))}</div>
      <label class="obrig">Para onde</label>
      <select id="en_dest"><option value=""></option>${Object.entries(DESTINOS).map(([g, l]) => `<optgroup label="${g}">${l.map(d => `<option>${d}</option>`).join("")}</optgroup>`).join("")}</select>
      <label>Prioridade</label><div class="seg" id="en_pri">
        <button data-p="Eletivo" class="on">Eletivo</button><button data-p="Prioritário">Prioritário</button><button data-p="Urgência">Urgência</button></div>
      <label class="obrig">Motivo</label>
      <div class="rapidos">${MOTIVOS_ENC.map(t => `<button type="button" data-mot="${esc(t)}">${esc(t.replace(/ — dente $/, ""))}</button>`).join("")}</div>
      <textarea id="en_mot" rows="2" style="margin-top:6px"></textarea>
      <label>Resumo clínico (já preenchido com o prontuário — revise)</label>
      <textarea id="en_hist" rows="5">${esc(resumo)}</textarea>
      <div id="en_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button class="verde" id="en_ok">Emitir encaminhamento</button></div>`, true);
    let prioridade = "Eletivo";
    $("en_pri").querySelectorAll("button").forEach(b => b.onclick = () => { prioridade = b.dataset.p;
      $("en_pri").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
    $("modal").querySelectorAll("[data-mot]").forEach(b => b.onclick = () => {
      const t = $("en_mot"); t.value = t.value.trim() ? t.value.trim() + "; " + b.dataset.mot : b.dataset.mot; t.focus(); });
    $("en_ok").onclick = () => {
      const m = t => { $("en_msg").className = "msg erro"; $("en_msg").textContent = t; };
      if (!$("en_dest").value) return m("Escolha para onde está encaminhando.");
      if (!$("en_mot").value.trim()) return m("Escreva o motivo do encaminhamento.");
      $("en_ok").disabled = true;
      emitirDocumento(at, "Encaminhamento", { destino: $("en_dest").value, prioridade, motivo: $("en_mot").value.trim(),
        resumo: $("en_hist").value.trim() }, $("en_msg")).then(ok => { if (!ok) $("en_ok").disabled = false; });
    };
  }

  // ---- Impressão (mesmo padrão da receita) ----
  async function imprimirDocumento(d){
    const [{ data: prof }, { data: cid }] = await Promise.all([
      sb.from("profissionais").select("nome, conselho, registro_conselho, uf_conselho").eq("id", d.profissional_id).maybeSingle(),
      sb.from("cidadaos").select("nome, nome_social, cpf, cns, data_nascimento").eq("id", d.cidadao_id).single()
    ]);
    const x = d.dados, br = t => esc(t || "").replace(/\n/g, "<br>");
    const pac = `<div class="pac"><b>Paciente:</b> ${esc(cid ? nomeCid(cid) : "")}${cid?.data_nascimento ? ` · <b>Nascimento:</b> ${dataBR(cid.data_nascimento)} (${esc(idade(cid.data_nascimento))})` : ""}
      ${cid?.cns ? ` · <b>CNS:</b> ${esc(cid.cns)}` : cid?.cpf ? ` · <b>CPF:</b> ${esc(fmtCPF(cid.cpf))}` : ""}</div>`;
    let titulo, corpo;
    if (d.tipo === "Exame"){
      titulo = "SOLICITAÇÃO DE EXAMES" + (x.urgente ? " · URGENTE" : "");
      corpo = pac + `<ol class="lista">${x.itens.map(i => `<li>${esc(i)}${x.dentes && /Radiografia|Tomografia/.test(i) ? ` — dente(s)/região: ${esc(x.dentes)}` : ""}</li>`).join("")}</ol>
        <p><b>Indicação clínica:</b> ${br(x.indicacao)}</p>`;
    } else if (d.tipo === "Atestado"){
      titulo = "ATESTADO";
      corpo = `<p class="texto">${esc(x.texto)}</p><p class="local">${esc(unidade.nome)}, ${new Date(d.criado_em).toLocaleDateString("pt-BR", { day:"numeric", month:"long", year:"numeric" })}.</p>`;
    } else {
      titulo = "ENCAMINHAMENTO";
      corpo = pac + `<p><b>Para:</b> ${esc(x.destino)} &nbsp;·&nbsp; <b>Prioridade:</b> ${esc(x.prioridade)}</p>
        <p><b>Motivo:</b> ${br(x.motivo)}</p>${x.resumo ? `<p><b>Resumo clínico:</b><br>${br(x.resumo)}</p>` : ""}
        <p style="margin-top:28px">Solicito avaliação e conduta. Agradeço a contrarreferência.</p>`;
    }
    const w = window.open("", "_blank", "width=820,height=1000");
    if (!w){ alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site."); return; }
    const bc = barraCabecalho("omni_doc_id", !!prof?.nome);
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.tipo)}</title>${estiloImpressao(CSS_IMP_RECEITA)}
 </head><body data-id="${bc.id}">${bc.html}
      ${cabDoc(prof, new Date(d.criado_em).toLocaleDateString("pt-BR"))}
      <h1>${titulo}</h1>${corpo}
      <div class="ass"><div></div>${esc(prof?.nome || "")}<br>${regProf(prof) || "CRO: ____________"}</div>
      ${bc.fim}</body></html>`);
    w.document.close();
  }

  // ================= ACOMPANHAMENTOS / BUSCA ATIVA (SAÚDE BUCAL) =================
  const LISTAS_ACOMP = [
    { k:"tratamento", nome:"Tratamento em aberto", cor:"#D9534F", desc:"Têm procedimento no plano e nenhuma consulta marcada." },
    { k:"gestante", nome:"Gestantes sem consulta odontológica", cor:"#c2185b", desc:"Gestação ativa e nenhum atendimento odontológico desde o início." },
    { k:"retorno", nome:"Retorno pendente", cor:"#f2a900", desc:"Saíram com indicação de retorno e não têm consulta marcada." },
    { k:"faltoso", nome:"Faltosos (60 dias)", cor:"#555", desc:"Faltaram a uma consulta e não remarcaram." },
    { k:"cronico", nome:"Hipertensos e diabéticos sem consulta no ano", cor:"#2E5E66", desc:"Condição crônica e nenhum atendimento odontológico nos últimos 12 meses." }
  ];
  const MSG_WHATS = {
    tratamento: n => `Olá, ${n}! Aqui é da equipe de saúde bucal da ${unidade.nome}. Seu tratamento odontológico ainda não terminou. Vamos marcar a próxima consulta?`,
    gestante: n => `Olá, ${n}! Aqui é da equipe de saúde bucal da ${unidade.nome}. Toda gestante tem direito a consulta com o dentista, e cuidar da boca na gravidez faz bem para você e para o bebê. Vamos marcar?`,
    retorno: n => `Olá, ${n}! Aqui é da equipe de saúde bucal da ${unidade.nome}. Está na hora do seu retorno com o dentista. Qual o melhor dia para você?`,
    faltoso: n => `Olá, ${n}! Aqui é da equipe de saúde bucal da ${unidade.nome}. Sentimos sua falta na consulta. Vamos remarcar?`,
    cronico: n => `Olá, ${n}! Aqui é da equipe de saúde bucal da ${unidade.nome}. Faz tempo que você não vem ao dentista, e para quem tem pressão alta ou diabetes a saúde da boca é ainda mais importante. Vamos marcar uma avaliação?`
  };
  let acompDados = null, acompFiltro = "tratamento";

  async function abrirAcomp(){
    const tela = $("abaAcomp");
    tela.innerHTML = '<div class="vazio">Montando as listas...</div>';
    const u = unidade.id, hoje = hojeISO();
    const d60 = new Date(Date.now() - 60*864e5).toISOString().slice(0,10);
    const [cid, proc, at, prob, ag, falt, cont] = await Promise.all([
      sb.from("cidadaos").select("id, nome, nome_social, data_nascimento, telefone").eq("unidade_id", u).eq("ativo", true).limit(10000),
      sb.from("procedimentos_odonto").select("cidadao_id").eq("unidade_id", u).eq("status", "Planejado").limit(20000),
      sb.from("atendimentos").select("cidadao_id, fim, conduta, condutas").eq("unidade_id", u).eq("status", "Finalizado").order("fim").limit(50000),
      sb.from("problemas").select("cidadao_id, descricao, inicio, criado_em").eq("unidade_id", u).eq("situacao", "Ativo").limit(20000),
      sb.from("agendamentos").select("cidadao_id, data").eq("unidade_id", u).gte("data", hoje).in("status", ["Agendado","Avisado","Confirmado","Cidadão presente"]).limit(20000),
      sb.from("agendamentos").select("cidadao_id, data").eq("unidade_id", u).eq("status", "Faltou").gte("data", d60).limit(20000),
      sb.from("contatos_busca_ativa").select("cidadao_id, resultado, meio, criado_em").eq("unidade_id", u).order("criado_em").limit(20000)
    ]);
    const err = [cid, proc, at, prob, ag, falt, cont].find(r => r.error);
    if (err){ tela.innerHTML = `<div class="vazio">Erro: ${esc(err.error.message)}</div>`; return; }

    const pessoa = new Map(cid.data.map(c => [c.id, c]));
    const ultimoAt = new Map(), proxAg = new Map(), ultContato = new Map(), pend = new Map();
    at.data.forEach(a => ultimoAt.set(a.cidadao_id, a));                       // ordenado por fim → fica o último
    ag.data.forEach(a => { if (!proxAg.has(a.cidadao_id) || a.data < proxAg.get(a.cidadao_id)) proxAg.set(a.cidadao_id, a.data); });
    cont.data.forEach(c => ultContato.set(c.cidadao_id, c));
    proc.data.forEach(p => pend.set(p.cidadao_id, (pend.get(p.cidadao_id) || 0) + 1));
    const atsDe = id => at.data.filter(a => a.cidadao_id === id);

    const L = { tratamento:[], gestante:[], retorno:[], faltoso:[], cronico:[] };
    const add = (k, id, situacao) => { const c = pessoa.get(id); if (c) L[k].push({ c, situacao }); };

    pend.forEach((n, id) => { if (!proxAg.has(id)) add("tratamento", id, `${n} procedimento(s) a fazer`); });

    const gestDesde = new Map();
    prob.data.filter(p => /gestan|grávid|gravid/i.test(p.descricao)).forEach(p => gestDesde.set(p.cidadao_id, p.inicio || p.criado_em.slice(0,10)));
    gestDesde.forEach((desde, id) => {
      const consultou = atsDe(id).some(a => a.fim && a.fim.slice(0,10) >= desde);
      if (!consultou) add("gestante", id, `Gestante desde ${dataBR(desde)}${proxAg.has(id) ? " · consulta marcada " + dataBR(proxAg.get(id)) : ""}`);
    });

    ultimoAt.forEach((a, id) => {
      const cs = condutasDe(a);
      if (cs.some(x => /^Retorno/.test(x)) && !proxAg.has(id))
        add("retorno", id, `Retorno para consulta agendada · último atendimento ${dataBR(a.fim.slice(0,10))}`);
    });

    const faltou = new Map(); falt.data.forEach(f => { if (!faltou.has(f.cidadao_id) || f.data > faltou.get(f.cidadao_id)) faltou.set(f.cidadao_id, f.data); });
    faltou.forEach((data, id) => { if (!proxAg.has(id)) add("faltoso", id, `Faltou em ${dataBR(data)}`); });

    const umAno = new Date(Date.now() - 365*864e5).toISOString();
    const cronicos = new Map();
    prob.data.forEach(p => { const t = /diabet/i.test(p.descricao) ? "Diabetes" : /hipertens/i.test(p.descricao) ? "Hipertensão" : null;
      if (t) cronicos.set(p.cidadao_id, [...new Set([...(cronicos.get(p.cidadao_id) || []), t])]); });
    cronicos.forEach((ts, id) => { const u2 = ultimoAt.get(id);
      if ((!u2 || u2.fim < umAno) && !proxAg.has(id))
        add("cronico", id, `${ts.join(" e ")} · ${u2 ? "último atendimento " + dataBR(u2.fim.slice(0,10)) : "nunca atendido na odontologia"}`); });

    Object.values(L).forEach(l => l.sort((a, b) => nomeCid(a.c).localeCompare(nomeCid(b.c))));
    acompDados = { L, ultimoAt, ultContato };
    desenharAcomp();
  }

  function desenharAcomp(){
    const { L, ultimoAt, ultContato } = acompDados, lista = LISTAS_ACOMP.find(l => l.k === acompFiltro), itens = L[acompFiltro];
    $("abaAcomp").innerHTML = `
      <div class="barra"><h2>Acompanhamentos · saúde bucal</h2><button class="sec" onclick="abrirAcomp()">Atualizar</button></div>
      <div class="cards-acomp">${LISTAS_ACOMP.map(l => `<button class="card-acomp ${l.k === acompFiltro ? "on" : ""}" data-l="${l.k}" style="--c:${l.cor}">
        <b>${L[l.k].length}</b><span>${l.nome}</span></button>`).join("")}</div>
      <div class="nada" style="margin:4px 0 10px">${esc(lista.desc)}</div>
      <div class="lista">${itens.length ? itens.map(({ c, situacao }) => {
        const ua = ultimoAt.get(c.id), uc = ultContato.get(c.id);
        return `<div class="item" style="cursor:default">
          <div class="avatar" style="background:color-mix(in srgb, ${lista.cor} 14%, #fff);color:${lista.cor}">${esc(iniciais(nomeCid(c)))}</div>
          <div class="dados"><b>${esc(nomeCid(c))} <span style="font-weight:400;color:var(--suave);font-size:12px">· ${esc(idade(c.data_nascimento))}${c.telefone ? " · " + esc(c.telefone) : ""}</span></b>
            <span>${esc(situacao)}${uc ? ` · último contato ${new Date(uc.criado_em).toLocaleDateString("pt-BR")} (${esc(uc.meio)}: ${esc(uc.resultado)})` : " · nenhum contato registrado"}</span></div>
          <div class="acoes-f" style="display:flex;gap:6px">
            ${c.telefone ? `<button class="sec mini" data-w="${c.id}">WhatsApp</button>` : ""}
            <button class="sec mini" data-ct="${c.id}">Registrar contato</button>
            <button class="sec mini" data-fr="${c.id}">Prontuário</button>
            <button class="mini" data-ag="${c.id}">Agendar</button></div></div>`; }).join("")
        : '<div class="vazio">Ninguém nesta lista. 🎉</div>'}</div>`;
    $("abaAcomp").querySelectorAll("[data-l]").forEach(b => b.onclick = () => { acompFiltro = b.dataset.l; desenharAcomp(); });
    const achar = id => itens.find(i => i.c.id === id).c;
    $("abaAcomp").querySelectorAll("[data-w]").forEach(b => b.onclick = () => {
      const c = achar(b.dataset.w); let tel = soDigitos(c.telefone); if (tel.length <= 11) tel = "55" + tel;
      window.open(`https://wa.me/${tel}?text=${encodeURIComponent(MSG_WHATS[acompFiltro](nomeCid(c).split(" ")[0]))}`, "_blank");
    });
    $("abaAcomp").querySelectorAll("[data-ct]").forEach(b => b.onclick = () => registrarContato(achar(b.dataset.ct), lista.nome));
    $("abaAcomp").querySelectorAll("[data-fr]").forEach(b => b.onclick = () => irProntuario(b.dataset.fr, { aba: "acomp", rotulo: "Acompanhamentos" }));
    $("abaAcomp").querySelectorAll("[data-ag]").forEach(b => b.onclick = () => agendarPaciente(achar(b.dataset.ag)));
  }

  function registrarContato(c, lista){
    abrirModal(`<h3>Registrar contato</h3><div class="sub">${esc(nomeCid(c))} · ${esc(lista)}</div>
      <label>Como foi o contato</label><select id="ct_meio">${["WhatsApp","Ligação","Visita do ACS","Presencial","Outro"].map(m => `<option>${m}</option>`).join("")}</select>
      <label>Resultado</label><select id="ct_res">${["Agendou","Vai retornar o contato","Não atendeu","Recusou","Número errado","Mudou de endereço","Outro"].map(m => `<option>${m}</option>`).join("")}</select>
      <label>Observação</label><input id="ct_obs">
      <div id="ct_msg" class="msg"></div>
      <div class="acoes"><button class="sec" onclick="fecharModal()">Cancelar</button><button id="ct_ok">Salvar</button></div>`);
    $("ct_ok").onclick = async () => {
      $("ct_ok").disabled = true;
      const { error } = await sb.from("contatos_busca_ativa").insert({ unidade_id: unidade.id, cidadao_id: c.id, lista,
        meio: $("ct_meio").value, resultado: $("ct_res").value, observacao: $("ct_obs").value.trim() || null });
      if (error){ $("ct_ok").disabled = false; $("ct_msg").className = "msg erro"; $("ct_msg").textContent = "Erro: " + error.message; return; }
      fecharModal(); abrirAcomp();
    };
  }

  // ================= CADASTRO DE USUÁRIOS =================
  $("linkSolicitar").onclick = e => { e.preventDefault(); mostrarForm("formSolicitar"); };
  $("verSenha").onclick = e => { e.preventDefault(); const c = $("senha"), ver = c.type === "password"; c.type = ver ? "text" : "password"; e.target.textContent = ver ? "Ocultar senha" : "Mostrar senha"; };
  $("linkVoltarLogin").onclick = e => { e.preventDefault(); mostrarForm("formLogin"); };

  // criar consultório ou entrar num consultório com o código
  let slTipo = "criar", slCodOk = null, slCodT;
  document.querySelectorAll("[data-sltipo]").forEach(b => b.onclick = () => {
    slTipo = b.dataset.sltipo;
    document.querySelectorAll("[data-sltipo]").forEach(x => x.classList.toggle("on", x === b));
    $("sl_box_criar").classList.toggle("oculto", slTipo !== "criar"); $("sl_box_entrar").classList.toggle("oculto", slTipo !== "entrar");
    $(slTipo === "criar" ? "sl_cons_nome" : "sl_codigo").focus();
  });
  $("sl_codigo").addEventListener("input", () => {
    const c = $("sl_codigo").value.trim().toUpperCase(), el = $("sl_cod_nome");
    slCodOk = null; el.className = "sl-cod"; el.textContent = ""; clearTimeout(slCodT);
    if (c.length < 6) return;
    slCodT = setTimeout(async () => {
      const { data, error } = await sb.rpc("consultorio_por_codigo", { c });
      if (c !== $("sl_codigo").value.trim().toUpperCase()) return;
      if (error){ el.className = "sl-cod erro"; el.textContent = "Não consegui conferir o código agora."; return; }
      slCodOk = data || null;
      el.className = "sl-cod " + (data ? "ok" : "erro"); el.textContent = data ? "✓ " + data : "Código não encontrado. Confira com o chefe do consultório.";
    }, 300);
  });

  $("formSolicitar").addEventListener("submit", async ev => {
    ev.preventDefault();
    const m = (t, ok) => { $("msgSolicitar").className = "msg " + (ok ? "ok" : "erro"); $("msgSolicitar").textContent = t; };
    const senha = $("sl_senha").value;
    if (slTipo === "criar" && !$("sl_cons_nome").value.trim()) return m("Informe o nome do consultório.");
    if (slTipo === "entrar" && !slCodOk) return m("Digite o código do consultório (o chefe do consultório te passa).");
    if (senha.length < 8) return m("A senha precisa ter pelo menos 8 caracteres.");
    if (senha !== $("sl_senha2").value) return m("As duas senhas não são iguais.");
    if ($("sl_prof").value === "Cirurgião-dentista" && !$("sl_reg").value.trim()) return m("Para cirurgião-dentista, informe o número do CRO.");
    $("btnSolicitar").disabled = true; m("Enviando...", true);
    const { data, error } = await sb.auth.signUp({ email: $("sl_email").value.trim(), password: senha, options: { data: {
      solicitacao: "sim", nome: $("sl_nome").value.trim(), ...(slTipo === "criar" ? { consultorio: $("sl_cons_nome").value.trim() } : { codigo: $("sl_codigo").value.trim().toUpperCase() }), profissao: $("sl_prof").value, pronome: $("sl_pron").value,
      conselho: $("sl_cons").value.trim().toUpperCase(), registro_conselho: $("sl_reg").value.trim(), uf_conselho: $("sl_uf").value.trim().toUpperCase(),
      cpf: soDigitos($("sl_cpf").value), telefone: $("sl_tel").value.trim() } } });
    $("btnSolicitar").disabled = false;
    if (error) return m(/registered|already/i.test(error.message) ? "Esse e-mail já tem conta. Volte e entre com ele." : "Erro: " + error.message);
    $("formSolicitar").reset(); slCodOk = null; $("sl_cod_nome").textContent = "";
    if (data.session){   // conta criada e liberada: já entra
      m("Conta criada! Entrando...", true);
      $("formSolicitar").classList.add("oculto"); $("formLogin").classList.remove("oculto");
      carregarUsuario(data.user);
    } else m("Conta criada! Confirme o e-mail que chegou na sua caixa de entrada e depois entre com seu e-mail e senha.", true);
  });

  // ============================================================
  // LEMBRETES
  // ============================================================
  let _lembretes = [];

  async function carregarLembretes(){
    const { data, error } = await sb.from("lembretes")
      .select("id, titulo, notas, data_lembrete, cumprido, cidadao_id, cidadaos(nome, nome_social)")
      .eq("unidade_id", unidade.id).eq("cumprido", false)
      .order("data_lembrete");
    if (error){ console.warn("Lembretes:", error.message); return; }
    _lembretes = data || [];
    renderizarLembretes();
  }

  function renderizarLembretes(){
    const painel = $("lemPainel"), lista = $("lemLista");
    if (!painel || !lista) return;
    const hoje = hojeISO();
    const ativos = _lembretes.filter(l => !l.cumprido);
    painel.classList.toggle("oculto", false);
    const nPend = ativos.filter(l => l.data_lembrete <= hoje).length, mb = $("menuBadge");
    if (mb){ mb.textContent = nPend; mb.classList.toggle("on", nPend > 0); }
    const wb = document.querySelector("#agDeitada .agd-menu .badge");   // mesmo número no botão de menu da semana deitada
    if (wb){ wb.textContent = nPend; wb.classList.toggle("on", nPend > 0); }
    if (!ativos.length){
      lista.innerHTML = '<div class="lem-vazio">Sem lembretes pendentes</div>';
      return;
    }
    lista.innerHTML = ativos.map(l => {
      const venc = l.data_lembrete < hoje, ehHj = l.data_lembrete === hoje;
      const nomePac = l.cidadaos ? esc(nomeCid(l.cidadaos)) : "";
      const dataFmt = dataBR(l.data_lembrete);
      const cls = venc ? "venc" : ehHj ? "hoje" : "";
      return `<div class="lem-item ${cls}" data-lem="${l.id}">
        <b>${esc(l.titulo)}</b>
        <small>${dataFmt}${nomePac ? " · " + nomePac : ""}${l.notas ? " · " + esc(l.notas) : ""}</small>
        <button class="lem-x" data-lemx="${l.id}" title="Marcar como feito">✓</button>
      </div>`;
    }).join("");
    lista.querySelectorAll("[data-lem]").forEach(el => {
      el.onclick = e => { if (e.target.closest("[data-lemx]")) return; const l = _lembretes.find(x => String(x.id) === el.dataset.lem); if (l) abrirModalLembrete(l); };
    });
    lista.querySelectorAll("[data-lemx]").forEach(btn => btn.onclick = async () => {
      const { error } = await sb.from("lembretes").update({ cumprido: true }).eq("id", btn.dataset.lemx);
      if (!error){ _lembretes = _lembretes.filter(x => String(x.id) !== btn.dataset.lemx); renderizarLembretes(); }
    });
  }

  function abrirModalLembrete(lem, cidadaoId, nomePaciente){
    // lem pode ser objeto existente (edição) ou null (novo)
    const editar = lem && lem.id;
    const bg = document.createElement("div");
    bg.className = "lem-modal-bg";
    const hoje = hojeISO();
    bg.innerHTML = `<div class="lem-modal">
      <h3>${editar ? "Editar lembrete" : "Novo lembrete"}</h3>
      <label>Data do lembrete</label>
      <input type="date" id="lm_data" value="${lem?.data_lembrete || hoje}">
      <label>Título</label>
      <input type="text" id="lm_titulo" placeholder="Ex: Pós-operatório, Retorno, Ligar para confirmar" value="${esc(lem?.titulo || '')}">
      <label>Paciente (opcional)</label>
      <input type="text" id="lm_pac_nome" placeholder="Nome do paciente" value="${lem?.cidadaos ? esc(nomeCid(lem.cidadaos)) : (nomePaciente || '')}" autocomplete="off">
      <div id="lm_pac_res" style="position:relative"></div>
      <input type="hidden" id="lm_pac_id" value="${lem?.cidadao_id || cidadaoId || ''}">
      <label>Notas (opcional)</label>
      <textarea id="lm_notas" rows="2" placeholder="Observações...">${esc(lem?.notas || '')}</textarea>
      <div class="acoes">
        ${editar ? `<button class="sec mini vermelho" id="lm_del">Excluir</button><span style="flex:1"></span>` : ""}
        <button class="sec mini" id="lm_cancel">Cancelar</button>
        <button class="mini" id="lm_salvar">Salvar</button>
      </div>
    </div>`;
    document.body.appendChild(bg);
    bg.onclick = e => { if (e.target === bg) bg.remove(); };
    $("lm_cancel").onclick = () => bg.remove();

    // busca de paciente inline
    let _pacTimer;
    $("lm_pac_nome").oninput = () => {
      clearTimeout(_pacTimer);
      const q = $("lm_pac_nome").value.trim();
      if (q.length < 2){ $("lm_pac_id").value = ""; $("lm_pac_res").innerHTML = ""; return; }
      _pacTimer = setTimeout(async () => {
        const { data } = await sb.from("cidadaos").select("id, nome, nome_social, data_nascimento")
          .eq("unidade_id", unidade.id).ilike("nome", `%${q}%`).limit(5);
        const res = $("lm_pac_res");
        if (!res) return;
        if (!data?.length){ res.innerHTML = ""; return; }
        res.innerHTML = `<div style="background:#fff;border:1px solid var(--borda);border-radius:8px;position:absolute;z-index:200;width:100%;box-shadow:0 4px 12px rgba(0,0,0,.12)">
          ${data.map(p => `<div style="padding:8px 10px;cursor:pointer;font-size:12px;border-bottom:1px solid var(--borda)" data-pid="${p.id}" data-pnome="${esc(nomeCid(p))}">
            <b>${esc(nomeCid(p))}</b> <small style="color:var(--suave)">${idade(p.data_nascimento) || ""}</small></div>`).join("")}</div>`;
        res.querySelectorAll("[data-pid]").forEach(el => el.onclick = () => {
          $("lm_pac_id").value = el.dataset.pid;
          $("lm_pac_nome").value = el.dataset.pnome;
          res.innerHTML = "";
        });
      }, 300);
    };

    if (editar && $("lm_del")) $("lm_del").onclick = async () => {
      if (!await confirmar("Excluir este lembrete?")) return;
      await sb.from("lembretes").delete().eq("id", lem.id);
      _lembretes = _lembretes.filter(x => x.id !== lem.id);
      renderizarLembretes(); bg.remove();
    };

    $("lm_salvar").onclick = async () => {
      const titulo = $("lm_titulo").value.trim(), data_lembrete = $("lm_data").value;
      if (!titulo) return alert("Informe o título do lembrete.");
      if (!data_lembrete) return alert("Informe a data.");
      const payload = { titulo, data_lembrete, notas: $("lm_notas").value.trim() || null,
        cidadao_id: $("lm_pac_id").value || null };
      let error;
      if (editar){
        ({ error } = await sb.from("lembretes").update(payload).eq("id", lem.id));
        if (!error){ const idx = _lembretes.findIndex(x => x.id === lem.id);
          if (idx >= 0) _lembretes[idx] = { ..._lembretes[idx], ...payload }; }
      } else {
        const r = await sb.from("lembretes").insert({ ...payload, unidade_id: unidade.id,
          profissional_id: usuario.id, cumprido: false }).select("id, titulo, notas, data_lembrete, cumprido, cidadao_id, cidadaos(nome, nome_social)").single();
        error = r.error;
        if (!error) _lembretes.push(r.data);
      }
      if (error) return alert("Erro: " + error.message);
      renderizarLembretes(); bg.remove();
      // se prontuário aberto e é do mesmo paciente, recarrega seção
      if (prontuarioId && $("lm_pac_id").value === String(prontuarioId)) renderLembretesPront(prontuarioId);
    };
  }

  // lembretes no prontuário: renderiza seção
  async function renderLembretesPront(cidadaoId){
    const el = $("pr_lembretes"); if (!el) return;
    const { data } = await sb.from("lembretes").select("id, titulo, notas, data_lembrete, cumprido")
      .eq("unidade_id", unidade.id).eq("cidadao_id", cidadaoId).eq("cumprido", false).order("data_lembrete");
    const hoje = hojeISO();
    el.innerHTML = `<div class="bloco"><h4><span>Lembretes</span><button onclick="abrirModalLembrete(null,'${cidadaoId}', document.querySelector('#secProntuario .quem b')?.textContent)">+ Adicionar</button></h4>
      ${(data||[]).length ? (data||[]).map(l => {
        const venc = l.data_lembrete < hoje, ehHj = l.data_lembrete === hoje;
        const cor = venc ? "var(--erro)" : ehHj ? "var(--amarelo)" : "var(--azul)";
        return `<div class="linha"><div class="grow"><b style="color:${cor}">${esc(l.titulo)}</b>
          <small>${dataBR(l.data_lembrete)}${l.notas ? " · " + esc(l.notas) : ""}</small></div>
          <button class="sec mini" onclick="(async()=>{await sb.from('lembretes').update({cumprido:true}).eq('id',${l.id});_lembretes=_lembretes.filter(x=>x.id!==${l.id});renderizarLembretes();renderLembretesPront('${cidadaoId}')})()">✓ Feito</button></div>`;
      }).join("") : '<div class="nada">Nenhum lembrete.</div>'}
    </div>`;
  }

  // pedidos esperando: os de criar consultório (você) e os de entrar na equipe (o chefe)
  let pedidosAdmin = 0, pedidosEquipe = 0;
  async function contarPedidos(){
    const q = () => sb.from("solicitacoes_acesso").select("id", { count: "exact", head: true }).eq("status", "Pendente");
    pedidosAdmin = pedidosEquipe = 0;
    if (usuario.admin){ let r = await q().is("unidade_id", null); if (r.error) r = await q(); pedidosAdmin = r.count || 0; }
    if (usuario.chefe){ const r = await q().eq("unidade_id", unidade.id); if (!r.error) pedidosEquipe = r.count || 0; }
    const n = pedidosAdmin + pedidosEquipe;
    $("badgePedidos").textContent = n || ""; $("badgePedidos").classList.toggle("on", !!n);
    const a = document.querySelector('[data-cfa="usuarios"] .cont'); if (a) a.textContent = pedidosAdmin || "";
    const e = document.querySelector('[data-cfa="equipe"] .cont'); if (e) e.textContent = pedidosEquipe || "";
  }

  // ---- Equipe (chefe do consultório): código, pedidos e o que cada pessoa acessa ----
  const ACESSO_PADRAO = { recepcao: ["agenda", "pacientes"], asb: ["agenda", "pacientes", "prontuario"], tsb: ["agenda", "pacientes", "prontuario"],
    dentista: ["agenda", "pacientes", "prontuario"], gestor: MODULOS.map(x => x[0]) };
  async function cfgEquipe(){
    const raiz = $("cfg_corpo");
    const [u, sol, lots] = await Promise.all([
      sb.from("unidades").select("codigo, acessos").eq("id", unidade.id).maybeSingle(),
      sb.from("solicitacoes_acesso").select("id, nome, email, telefone, profissao, conselho, registro_conselho, uf_conselho, criado_em")
        .eq("unidade_id", unidade.id).eq("status", "Pendente").order("criado_em"),
      sb.from("lotacoes").select("id, cbo, cbo_descricao, perfil, admin, ativo, acessos, agenda_todos, profissional_id, profissionais(id, nome, email)")
        .eq("unidade_id", unidade.id)
    ]);
    const erro = u.error || sol.error || lots.error;
    if (erro){ raiz.innerHTML = `<div class="vazio">${/codigo|acessos|unidade_id|agenda_todos/.test(erro.message) ? "Rode o modulo23_equipe_permissoes.sql no Supabase." : "Erro: " + esc(erro.message)}</div>`; return; }
    const plano = u.data?.acessos?.length ? u.data.acessos : MODULOS.map(x => x[0]);
    const mods = MODULOS.filter(([k]) => plano.includes(k));
    const caixas = (sel, todos) => `<div class="eq-mods">${mods.map(([k, t]) => `<label class="chk"><input type="checkbox" data-mod="${k}" ${sel.includes(k) ? "checked" : ""}>${t}</label>`).join("")}
      <label class="chk eq-todos"><input type="checkbox" data-todos ${todos ? "checked" : ""}>Vê a agenda de todos</label></div>`;
    const lerCaixas = box => ({ acessos: [...box.querySelectorAll("[data-mod]:checked")].map(c => c.dataset.mod), todos: !!box.querySelector("[data-todos]")?.checked });
    const equipe = (lots.data || []).filter(l => l.profissionais).sort((a, b) => (b.admin - a.admin) || (b.ativo - a.ativo) || a.profissionais.nome.localeCompare(b.profissionais.nome));
    raiz.innerHTML = `<div class="bloco eq-codigo"><div><span>Código do consultório</span><b id="eq_cod">${esc(u.data?.codigo || "—")}</b></div>
        <div class="eq-cod-bt"><button class="sec mini" id="eq_copiar">Copiar</button><button class="sec mini" id="eq_novo">Gerar outro</button></div></div>
      ${sol.data.length ? `<h4 class="eq-tit">Pedidos para entrar (${sol.data.length})</h4>` : ""}
      ${sol.data.map(x => { const pi = sugerirPerfil(x.profissao), pf = PERFIS[pi];
        return `<div class="bloco eq-item" data-sol="${x.id}">
          <b>${esc(x.nome)}</b>
          <div class="nada">${esc([x.email, x.profissao, [x.conselho, x.registro_conselho].filter(Boolean).join(" ") + (x.uf_conselho && x.registro_conselho ? "/" + x.uf_conselho : ""), x.telefone].filter(Boolean).join(" · "))}</div>
          <label>Função</label><select class="eq_perf">${PERFIS.map((p, i) => `<option value="${i}" ${i === pi ? "selected" : ""}>${esc(p[2])}</option>`).join("")}</select>
          <label>Pode acessar</label>${caixas(ACESSO_PADRAO[pf[0]] || ["agenda", "pacientes"], pf[0] === "recepcao")}
          <div class="acoes"><button class="sec mini eq_rec">Recusar</button><button class="verde mini eq_ok">Aprovar</button></div></div>`; }).join("")}
      <h4 class="eq-tit">Equipe</h4>
      ${equipe.map(l => `<div class="bloco eq-item${l.ativo ? "" : " inativo"}" data-lot="${l.id}">
          <div class="eq-pessoa"><div><b>${esc(l.profissionais.nome)}</b><div class="nada">${esc(l.cbo_descricao || l.perfil || "")}${l.profissionais.email ? " · " + esc(l.profissionais.email) : ""}</div></div>
            ${l.admin ? `<span class="tag">Chefe</span>` : l.profissional_id === usuario.id ? "" : `
            <button class="sec mini eq_at" data-v="${l.ativo ? 0 : 1}">${l.ativo ? "Tirar da equipe" : "Colocar de volta"}</button>
            <button class="sec mini vermelho eq_del" title="Excluir de vez e liberar o e-mail">Excluir</button>
          `}</div>
          ${l.admin ? `<div class="eq-mods"><label class="chk eq-todos"><input type="checkbox" data-todos ${l.agenda_todos ? "checked" : ""}>Vê a agenda de todos</label></div>`
            : l.ativo ? caixas(l.acessos?.length ? l.acessos : plano, l.agenda_todos) : ""}
        </div>`).join("")}
      <h4 class="eq-tit" style="margin-top:28px">Acesso padrão por função</h4>
      <p class="nada" style="margin:0 0 4px;font-size:11.5px">Quando você aprovar alguém, os módulos abaixo já vêm marcados automaticamente de acordo com a função escolhida. Você pode ajustar caso a caso.</p>
      <div class="pf-grade" id="eq_perfis_grade">
        ${[
          ["recepcao","Recepção","Agenda e pacientes; acesso operacional do dia a dia.",`<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`],
          ["asb","Auxiliar (ASB)","Apoia os atendimentos e registra informações no prontuário.",`<svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 1 1 0 10A5 5 0 0 1 12 2z"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`],
          ["tsb","Técnico (TSB)","Realiza procedimentos e acompanha o prontuário clínico.",`<svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 1 1 0 10A5 5 0 0 1 12 2z"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`],
          ["dentista","Dentista","Atendimento clínico completo: agenda, pacientes e prontuário.",`<svg viewBox="0 0 24 24"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>`],
          ["gestor","Gestor","Visão completa: todos os módulos ativos no consultório.",`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M8.46 8.46a5 5 0 0 0 0 7.07"/></svg>`]
        ].map(([chave, titulo, desc, icone]) => {
          const sel = ACESSO_PADRAO[chave] || ["agenda","pacientes"];
          return `<div class="pf-card" data-pf="${chave}">
            <div class="pf-card-topo"><div class="pf-icone">${icone}</div></div>
            <b>${titulo}</b><p>${desc}</p>
            <div class="pf-mods">${mods.map(([k,t]) => `<label class="chk"><input type="checkbox" data-pmod="${k}" data-pfkey="${chave}" ${sel.includes(k)?"checked":""}>${t}</label>`).join("")}</div>
          </div>`;
        }).join("")}
      </div>
      <div id="eq_msg" class="msg"></div>`;
    const msg = (t, ok) => msgCfg("eq_msg", t, ok);
    $("eq_copiar").onclick = async () => aviso(await copiarTexto($("eq_cod").textContent) ? "Código copiado." : "Não consegui copiar.");
    // perfis padrão: atualiza ACESSO_PADRAO em memória ao mudar checkbox
    raiz.querySelectorAll("[data-pmod]").forEach(c => c.onchange = () => {
      const chave = c.dataset.pfkey;
      ACESSO_PADRAO[chave] = [...raiz.querySelectorAll(`[data-pfkey="${chave}"][data-pmod]:checked`)].map(x => x.dataset.pmod);
      if (!ACESSO_PADRAO[chave].length){ c.checked = true; ACESSO_PADRAO[chave] = [c.dataset.pmod]; msg("Deixe ao menos um módulo marcado para esta função."); }
    });
    $("eq_novo").onclick = async () => {
      if (!await confirmar("Gerar outro código? O código atual para de funcionar para quem ainda não criou a conta.")) return;
      const { data, error } = await sb.rpc("novo_codigo_consultorio", { u: unidade.id });
      if (error) return msg("Erro: " + error.message);
      $("eq_cod").textContent = data;
    };
    raiz.querySelectorAll("[data-sol]").forEach(box => {
      const id = box.dataset.sol;
      box.querySelector(".eq_perf").onchange = e => {   // trocou a função: sugere os acessos dela
        const pf = PERFIS[+e.target.value], pad = ACESSO_PADRAO[pf[0]] || ["agenda", "pacientes"];
        box.querySelectorAll("[data-mod]").forEach(c => c.checked = pad.includes(c.dataset.mod));
        box.querySelector("[data-todos]").checked = pf[0] === "recepcao";
      };
      box.querySelector(".eq_ok").onclick = async () => {
        const pf = PERFIS[+box.querySelector(".eq_perf").value], c = lerCaixas(box);
        if (!c.acessos.length) return msg("Marque pelo menos uma parte do sistema para essa pessoa.");
        const { error } = await sb.rpc("aprovar_equipe", { p_id: id, p_cbo: pf[1], p_cbo_descricao: pf[2], p_perfil: pf[0], p_acessos: c.acessos, p_agenda_todos: c.todos });
        if (error) return msg("Erro: " + error.message);
        contarPedidos(); cfgEquipe(); aviso("Aprovado. A pessoa já consegue entrar.");
      };
      box.querySelector(".eq_rec").onclick = async () => {
        const motivo = prompt("Motivo da recusa (opcional — a pessoa vai ver):", ""); if (motivo === null) return;
        const { error } = await sb.rpc("recusar_equipe", { p_id: id, p_motivo: motivo });
        if (error) return msg("Erro: " + error.message);
        contarPedidos(); cfgEquipe();
      };
    });
    raiz.querySelectorAll("[data-lot]").forEach(box => {
      const id = box.dataset.lot, l = equipe.find(x => String(x.id) === id);
      const salvar = async mud => {
        const { error } = await sb.from("lotacoes").update(mud).eq("id", id);
        if (error){ msg("Erro: " + error.message); cfgEquipe(); return false; }
        aviso("Salvo."); return true;
      };
      box.querySelectorAll("[data-mod],[data-todos]").forEach(c => c.onchange = () => {
        const v = lerCaixas(box);
        if (!l.admin && !v.acessos.length){ c.checked = true; return msg("A pessoa precisa ter pelo menos uma parte liberada. Para tirar o acesso, use “Tirar da equipe”."); }
        salvar(l.admin ? { agenda_todos: v.todos } : { acessos: v.acessos, agenda_todos: v.todos });
      });
      const at = box.querySelector(".eq_at");
      if (at) at.onclick = async () => {
        const voltar = at.dataset.v === "1";
        if (!voltar && !await confirmar(`Tirar ${l.profissionais.nome} da equipe? Ela deixa de entrar neste consultório, mas tudo o que registrou continua.`)) return;
        if (await salvar({ ativo: voltar })) cfgEquipe();
      };
      const del = box.querySelector(".eq_del");
      if (del) del.onclick = async () => {
        if (!await confirmar(`Excluir ${l.profissionais.nome} completamente desta equipe?\n\nTudo o que ela registrou continua no sistema. O e-mail dela fica liberado para criar uma nova conta se precisar entrar novamente.`)) return;
        del.disabled = true; del.textContent = "Excluindo...";
        const { data, error } = await sb.rpc("excluir_membro_equipe", { p_lotacao_id: String(id) });
        del.disabled = false; del.textContent = "Excluir";
        if (error){
          alert(/Could not find the function|does not exist|PGRST202/i.test(error.message)
            ? "A função de exclusão ainda não existe no banco. Rode o excluir_membro.sql no Supabase e tente de novo."
            : "Não deu para excluir: " + error.message);
          return;
        }
        if (typeof data === "string" && data.startsWith("ERRO:")){ alert(data.replace("ERRO: ", "")); return; }
        aviso(data || "Excluído. O e-mail foi liberado.");
        contarPedidos(); cfgEquipe();
      };
    });
  }

  // perfis que o administrador pode dar (com CBO)
  const PERFIS = [
    ["dentista","223293","Cirurgião-dentista da estratégia de saúde da família"], ["dentista","223208","Cirurgião-dentista clínico geral"],
    ["tsb","322405","Técnico em saúde bucal"], ["asb","322430","Auxiliar em saúde bucal"],
    ["medico","225142","Médico da estratégia de saúde da família"], ["enfermeiro","223565","Enfermeiro da estratégia de saúde da família"],
    ["tecnico_enfermagem","322245","Técnico de enfermagem da estratégia de saúde da família"],
    ["recepcao","422105","Recepcionista"], ["acs","515105","Agente comunitário de saúde"], ["gestor","131210","Gerente de serviços de saúde"]
  ];
  const sugerirPerfil = prof => ({ "Cirurgião-dentista":1, "Técnico em saúde bucal (TSB)":2, "Auxiliar em saúde bucal (ASB)":3, "Médico":4,
    "Enfermeiro":5, "Técnico de enfermagem":6, "Recepção / administrativo":7, "Agente comunitário de saúde":8, "Gestor / coordenador":9 })[prof] ?? 0;

  async function abrirPedidos(raiz){
    raiz = raiz || $("cfg_corpo");
    const [sol, uni, profs] = await Promise.all([
      sb.from("solicitacoes_acesso").select("*").order("criado_em", { ascending:false }).limit(100),
      sb.from("unidades").select("id, nome, cnes, acessos, codigo").eq("ativo", true).order("nome")
        .then(r => r.error ? sb.from("unidades").select("id, nome, cnes").eq("ativo", true).order("nome") : r),
      sb.from("profissionais").select("id, nome, email, admin, ativo, conselho, registro_conselho, criado_em, lotacoes(cbo_descricao, perfil, ativo, admin, unidade_id)").order("nome")
    ]);
    if (sol.error || profs.error){ raiz.innerHTML = `<div class="vazio">Erro: ${esc((sol.error || profs.error).message)} · rode o modulo18_consultorios.sql no Supabase.</div>`; return; }
    const pend = sol.data.filter(x => x.status === "Pendente" && !x.unidade_id), outros = sol.data.filter(x => x.status !== "Pendente");
    const lista = profs.data || [];
    const nomeUni = id => uni.data?.find(u => u.id === id)?.nome || "—";
    const consultorios = (uni.data || []).map(u => {
      const lots = lista.flatMap(p => (p.lotacoes || []).filter(l => l.ativo && l.unidade_id === u.id).map(l => ({ p, l })));
      return { u, donos: lots.filter(x => x.l.admin).map(x => x.p.nome), equipe: new Set(lots.map(x => x.p.id)).size };
    });
    raiz.innerHTML = (`<div class="sub" style="margin-bottom:4px">${consultorios.length} consultório${consultorios.length === 1 ? "" : "s"} · ${lista.filter(u => u.ativo).length} com acesso</div>
      <label style="margin-top:14px">Consultórios</label>
      <div>${consultorios.map(c => { const pl = c.u.acessos?.length ? c.u.acessos : MODULOS.map(x => x[0]);
        const espera = sol.data.filter(x => x.status === "Pendente" && x.unidade_id === c.u.id).length;
        return `<div class="bloco eq-item" data-plano="${c.u.id}"><b>${esc(c.u.nome)}</b>
          <div class="nada">${esc(c.donos.length ? "Chefe: " + c.donos.join(", ") : "sem chefe")} · ${c.equipe} pessoa${c.equipe === 1 ? "" : "s"}${c.u.codigo ? " · código " + esc(c.u.codigo) : ""}${espera ? ` · ${espera} pedido${espera === 1 ? "" : "s"} esperando o chefe` : ""}</div>
          ${"acessos" in c.u ? `<div class="eq-mods">${MODULOS.map(([k, t]) => `<label class="chk"><input type="checkbox" data-pm="${k}" ${pl.includes(k) ? "checked" : ""}>${t}</label>`).join("")}</div>` : ""}</div>`; }).join("")}</div>
      <label style="margin-top:14px">Pessoas</label>
      <div>${lista.map(u => `<div class="linha"><div class="grow"><b>${esc(u.nome)}${u.admin ? ' <span class="tag">Dono do sistema</span>' : ""}</b>
          <small>${esc([u.email, (u.lotacoes || []).filter(l => l.ativo).map(l => nomeUni(l.unidade_id) + (l.admin ? " (chefe)" : "")).join(", ") || "sem consultório"].filter(Boolean).join(" · "))}</small></div>
          <span class="tag-proc ${u.ativo ? "Realizado" : "Planejado"}">${u.ativo ? "Ativo" : "Desativado"}</span>
          ${u.id === usuario.id ? "" : `<button class="sec mini" data-uativo="${u.id}" data-v="${u.ativo ? "0" : "1"}">${u.ativo ? "Desativar" : "Reativar"}</button>`}</div>`).join("")}</div>
      ${pend.length ? `<label style="margin-top:16px">Pedidos aguardando aprovação (${pend.length})</label>` : ""}
      ${pend.map(x => `<div class="bloco" style="margin-top:10px" data-sol="${x.id}">
        <b style="font-size:14px">${esc(x.nome)}</b>
        <div class="nada">${esc(x.email)} · ${esc(x.profissao || "profissão não informada")}${x.conselho || x.registro_conselho ? " · " + esc([x.conselho, x.registro_conselho].filter(Boolean).join(" ")) + (x.uf_conselho ? "/" + esc(x.uf_conselho) : "") : ""}
          ${x.telefone ? " · " + esc(x.telefone) : ""} · pedido em ${new Date(x.criado_em).toLocaleString("pt-BR")}</div>
        <div class="grade" style="margin-top:4px">
          <div><label>Consultório</label><select class="p_uni"><option value="">Novo: ${esc(x.consultorio || "Consultório " + x.nome)}</option>${uni.data.map(u => `<option value="${u.id}">Entrar na equipe de ${esc(u.nome)}</option>`).join("")}</select></div>
          <div><label>Perfil e ocupação (CBO)</label><select class="p_perf">${PERFIS.map((pf, i) => `<option value="${i}" ${i === sugerirPerfil(x.profissao) ? "selected" : ""}>${esc(pf[2])} · ${pf[1]}</option>`).join("")}</select></div>
        </div>
        <label class="chk p_admbox oculto"><input type="checkbox" class="p_adm"> Chefe desse consultório</label>
        <div class="acoes" style="margin-top:8px"><button class="sec mini p_rec">Recusar</button><button class="verde mini p_ok">Aprovar</button></div>
      </div>`).join("")}
      `);
    // plano do consultório: o que ele pode usar (o chefe e a equipe ficam dentro disso)
    raiz.querySelectorAll("[data-plano]").forEach(box => box.querySelectorAll("[data-pm]").forEach(c => c.onchange = async () => {
      const ac = [...box.querySelectorAll("[data-pm]:checked")].map(x => x.dataset.pm);
      if (!ac.length){ c.checked = true; return alert("O consultório precisa ter pelo menos uma parte liberada."); }
      const { error } = await sb.from("unidades").update({ acessos: ac }).eq("id", box.dataset.plano);
      if (error){ alert("Erro: " + error.message); c.checked = !c.checked; return; }
      aviso("Plano salvo. Vale a partir da próxima vez que a equipe entrar.");
    }));
    raiz.querySelectorAll("[data-uativo]").forEach(b => b.onclick = async () => {
      const ativar = b.dataset.v === "1", nome = lista.find(u => u.id === b.dataset.uativo)?.nome;
      if (!await confirmar(ativar ? `Reativar o acesso de ${nome}?` : `Desativar o acesso de ${nome}?\nEla não consegue mais entrar, mas tudo o que registrou continua no sistema. Dá para reativar depois.`)) return;
      const { error } = await sb.from("profissionais").update({ ativo: ativar }).eq("id", b.dataset.uativo);
      if (error){ alert("Erro: " + error.message); return; }
      abrirPedidos(raiz);
    });
    raiz.querySelectorAll("[data-sol]").forEach(box => {
      const id = box.dataset.sol;
      box.querySelector(".p_uni").onchange = e => box.querySelector(".p_admbox").classList.toggle("oculto", !e.target.value);
      box.querySelector(".p_ok").onclick = async () => {
        const pf = PERFIS[+box.querySelector(".p_perf").value], adm = box.querySelector(".p_adm").checked;
        const { error } = await sb.rpc("aprovar_acesso", { p_id: id, p_unidade: box.querySelector(".p_uni").value || null,
          p_cbo: pf[1], p_cbo_descricao: pf[2], p_perfil: pf[0], p_admin: adm });
        if (error){ alert("Erro: " + error.message); return; }
        contarPedidos(); abrirPedidos(raiz);
      };
      box.querySelector(".p_rec").onclick = async () => {
        const motivo = prompt("Motivo da recusa (opcional — a pessoa vai ver):", "");
        if (motivo === null) return;
        const { error } = await sb.from("solicitacoes_acesso").update({ status: "Recusado", motivo_recusa: motivo.trim() || null,
          analisado_por: usuario.id, analisado_em: new Date().toISOString() }).eq("id", id);
        if (error){ alert("Erro: " + error.message); return; }
        contarPedidos(); abrirPedidos(raiz);
      };
    });
  }

  // ---- esqueci a senha ----
  const formsLogin = ["formLogin", "formSolicitar", "formEsqueci", "formNovaSenha"];
  const mostrarForm = id => formsLogin.forEach(f => $(f).classList.toggle("oculto", f !== id));
  $("linkEsqueci").onclick = e => { e.preventDefault(); $("es_email").value = $("email").value; $("msgEsqueci").textContent = ""; mostrarForm("formEsqueci"); };
  document.querySelectorAll(".voltarLogin").forEach(a => a.onclick = e => { e.preventDefault(); mostrarForm("formLogin"); });
  $("formEsqueci").addEventListener("submit", async ev => {
    ev.preventDefault();
    const m = (t, ok) => { $("msgEsqueci").className = "msg " + (ok ? "ok" : "erro"); $("msgEsqueci").textContent = t; };
    $("btnEsqueci").disabled = true; m("Enviando...", true);
    const { error } = await sb.auth.resetPasswordForEmail($("es_email").value.trim(), { redirectTo: location.origin + location.pathname });
    $("btnEsqueci").disabled = false;
    if (error) return m(/rate|seconds|limit/i.test(error.message) ? "Muitos pedidos seguidos. Espere alguns minutos e tente de novo." : "Erro: " + error.message);
    m("Pronto! Se esse e-mail tiver conta, chega um link em alguns minutos. Olhe também a caixa de spam.", true);
  });
  $("formNovaSenha").addEventListener("submit", async ev => {
    ev.preventDefault();
    const m = (t, ok) => { $("msgNovaSenha").className = "msg " + (ok ? "ok" : "erro"); $("msgNovaSenha").textContent = t; };
    const senha = $("ns_senha").value;
    if (senha.length < 8) return m("A senha precisa ter pelo menos 8 caracteres.");
    if (senha !== $("ns_senha2").value) return m("As duas senhas não são iguais.");
    $("btnNovaSenha").disabled = true;
    const { data, error } = await sb.auth.updateUser({ password: senha });
    $("btnNovaSenha").disabled = false;
    if (error) return m("Erro: " + error.message + " · peça um novo link.");
    history.replaceState(null, "", location.pathname);
    mostrarForm("formLogin"); carregarUsuario(data.user);
  });
  let recuperandoSenha = /type=recovery/.test(location.hash + location.search);
  sb.auth.onAuthStateChange(ev => { if (ev === "PASSWORD_RECOVERY"){ recuperandoSenha = true; mostrar("telaLogin"); mostrarForm("formNovaSenha"); } });

  // Já logado? entra direto (menos quando veio do link de nova senha)
  sb.auth.getSession().then(({ data }) => {
    if (recuperandoSenha){ mostrar("telaLogin"); mostrarForm("formNovaSenha"); return; }
    if (data.session){ carregarUsuario(data.session.user); return; }
    mostrar("telaLogin");
  });
