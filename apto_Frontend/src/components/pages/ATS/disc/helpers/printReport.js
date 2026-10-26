import { RELATORIO_TEXTOS } from '../constants';

export function exportDISCReport(candidato, stats) {
  if (!stats || !candidato) return;

  const { factors, predominante, secundario, raw } = stats;
  const p = RELATORIO_TEXTOS[predominante.key];
  const s = RELATORIO_TEXTOS[secundario.key];
  const dataRef = raw.data_fim ? new Date(raw.data_fim).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

  const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Relatório DISC – ${candidato.nome}</title>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet">
<style>
  :root {
    --D: #C0392B; --I: #E67E22; --S: #27AE60; --C: #2980B9;
    --bg: #F5F1EB; --dark: #1A1A1A; --mid: #4A4A4A; --light: #9A9A9A;
    --card: #FFFFFF; --border: #E0D9CF;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body { font-family: 'DM Sans', sans-serif; background: var(--bg); color: var(--dark); line-height: 1.7; }
  .cover { background: var(--dark); color: white; padding: 70px 60px 60px; position: relative; overflow: hidden; }
  .cover::before { content: 'DISC'; position: absolute; right: -30px; top: 50%; transform: translateY(-50%); font-family: 'Playfair Display', serif; font-size: 220px; font-weight: 900; color: rgba(255,255,255,0.04); letter-spacing: -10px; pointer-events: none; }
  .cover-label { font-size: 11px; letter-spacing: 4px; text-transform: uppercase; color: #B0A090; margin-bottom: 18px; }
  .cover h1 { font-family: 'Playfair Display', serif; font-size: 46px; font-weight: 700; line-height: 1.1; margin-bottom: 8px; }
  .cover-sub { font-size: 15px; color: #B0A090; margin-bottom: 40px; }
  .cover-info { display: flex; gap: 50px; flex-wrap: wrap; }
  .cover-info-item label { display: block; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #777; margin-bottom: 4px; }
  .cover-info-item span { font-size: 14px; color: #DDD; }
  .badge-row { display: flex; background: var(--dark); border-top: 1px solid #333; }
  .badge { flex: 1; padding: 22px 0; text-align: center; position: relative; border-right: 1px solid #333; }
  .badge:last-child { border-right: none; }
  .badge-letter { font-family: 'Playfair Display', serif; font-size: 32px; font-weight: 900; display: block; }
  .badge-pct { font-size: 13px; font-weight: 600; display: block; margin-top: 2px; }
  .badge-name { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #666; display: block; margin-top: 4px; }
  .badge-D { color: var(--D); } .badge-I { color: var(--I); } .badge-S { color: var(--S); } .badge-C { color: var(--C); }
  .content { padding: 50px 60px; max-width: 1000px; margin: 0 auto; }
  .section { margin-bottom: 48px; page-break-inside: avoid; }
  .section-title { font-family: 'Playfair Display', serif; font-size: 22px; font-weight: 700; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 2px solid var(--border); display: flex; align-items: center; gap: 12px; }
  .section-title .num { font-size: 11px; font-weight: 600; letter-spacing: 3px; color: var(--light); text-transform: uppercase; }
  .chart-wrap { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 32px; }
  .chart-row { margin-bottom: 22px; }
  .chart-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
  .chart-label { font-size: 13px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; }
  .chart-desc { font-size: 12px; color: var(--light); }
  .chart-pct { font-size: 20px; font-weight: 700; }
  .bar-track { background: #EDE8E0; border-radius: 6px; height: 14px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 6px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 26px 30px; margin-bottom: 16px; }
  .card-title { font-size: 12px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 10px; }
  .card p { font-size: 14.5px; color: var(--mid); line-height: 1.8; }
  .dim-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .dim-card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 24px; }
  .dim-header { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
  .dim-letter { width: 40px; height: 40px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-family: 'Playfair Display', serif; font-size: 22px; font-weight: 900; color: white; }
  .dim-info h3 { font-size: 15px; font-weight: 600; }
  .dim-info .intensity { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; }
  .tag-list { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 4px; }
  .tag { padding: 7px 16px; border-radius: 20px; font-size: 13px; font-weight: 500; background: var(--card); border: 1px solid var(--border); color: var(--mid); }
  .points-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .points-card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 24px; }
  .points-card h3 { font-size: 13px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 14px; }
  .points-card ul { list-style: none; padding: 0; }
  .points-card ul li { font-size: 14px; color: var(--mid); padding: 8px 0; border-bottom: 1px solid var(--border); display: flex; gap: 10px; }
  .points-card ul li:last-child { border-bottom: none; }
  .acao { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 26px 30px; margin-bottom: 16px; display: flex; gap: 20px; }
  .acao-num { font-family: 'Playfair Display', serif; font-size: 36px; font-weight: 900; color: var(--border); line-height: 1; min-width: 40px; }
  .acao-body h3 { font-size: 15px; font-weight: 600; margin-bottom: 8px; }
  .footer { background: var(--dark); color: #555; text-align: center; font-size: 12px; padding: 28px; letter-spacing: 1px; }
  @media print { .content { padding: 30px; } .cover { padding: 50px 40px; } }
</style>
</head>
<body>

<div class="cover">
  <p class="cover-label">Relatório de Perfil Comportamental</p>
  <h1>${candidato.nome.replace(' ', '<br>')}</h1>
  <p class="cover-sub">Análise DISC — Mapeamento Comportamental</p>
  <div class="cover-info">
    <div class="cover-info-item"><label>Nome Completo</label><span>${candidato.nome}</span></div>
    <div class="cover-info-item"><label>CPF</label><span>${candidato.cpf || '---'}</span></div>
    <div class="cover-info-item"><label>Data de Resposta</label><span>${dataRef}</span></div>
    <div class="cover-info-item"><label>Metodologia</label><span>DISC Comportamental</span></div>
  </div>
</div>

<div class="badge-row">
  ${factors.map(f => `
    <div class="badge badge-${f.key}">
      <span class="badge-letter">${f.key}</span>
      <span class="badge-pct">${f.percNat}%</span>
      <span class="badge-name">${f.label}</span>
    </div>
  `).join('')}
</div>

<div class="content">
  <div class="section">
    <div class="section-title"><span class="num">01</span> Gráfico DISC — Resultado Percentual</div>
    <div class="chart-wrap">
      ${factors.map(f => `
        <div class="chart-row">
          <div class="chart-header">
            <span class="chart-label" style="color:var(--${f.key})">${f.key} — ${f.label}</span>
            <span class="chart-desc">Pontuação: ${f.ptsNat} pontos</span>
            <span class="chart-pct" style="color:var(--${f.key})">${f.percNat}%</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${f.percNat}%; background:var(--${f.key})"></div></div>
        </div>
      `).join('')}
      <p style="margin-top:20px;font-size:12px;color:var(--light);text-align:right">Total: ${stats.natural.total} pontos · Escala percentual calculada sobre o total acumulado</p>
    </div>
  </div>

  <div class="section">
    <div class="section-title"><span class="num">02</span> Resumo Executivo do Perfil</div>
    <div class="card">
      <p>${candidato.nome.split(' ')[0]} apresenta um perfil comportamental com <strong>predominância no fator ${predominante.label} (${predominante.percNat}%)</strong>, ${p.resumo} Como perfil secundário, destaca-se o <strong>fator ${secundario.label} (${secundario.percNat}%)</strong>, ${s.resumo.replace('orientada', 'orientado')}</p>
      <br>
      <p>Esse perfil <strong>${predominante.key}/${secundario.key}</strong> caracteriza profissionais que buscam ${predominante.key === 'D' ? 'controle sobre os resultados' : 'engajamento das pessoas'} e, ao mesmo tempo, ${secundario.key === 'C' ? 'prezam pela qualidade e exatidão' : 'mantêm a harmonia'}. ${candidato.nome.split(' ')[0]} tende a agir de forma ${predominante.key === 'D' ? 'franca e direta' : 'colaborativa'}.</p>
    </div>
  </div>

  <div class="section">
    <div class="section-title"><span class="num">03</span> Interpretação das Dimensões DISC</div>
    <div class="dim-grid">
      ${factors.map(f => `
        <div class="dim-card">
          <div class="dim-header">
            <div class="dim-letter" style="background:var(--${f.key})">${f.key}</div>
            <div class="dim-info">
              <h3>${f.label}</h3>
              <span class="intensity" style="color:var(--${f.key})">● ${f.percNat > 25 ? 'Alto' : f.percNat > 15 ? 'Moderado' : 'Baixo'} — ${f.percNat}%</span>
            </div>
          </div>
          <p>${RELATORIO_TEXTOS[f.key].dimensao}</p>
        </div>
      `).join('')}
    </div>
  </div>

  <div class="section">
    <div class="section-title"><span class="num">04</span> Características Predominantes</div>
    <div class="tag-list">
      ${p.tags.concat(s.tags).map(tag => `<span class="tag">${tag}</span>`).join('')}
    </div>
  </div>

  <div class="section">
    <div class="section-title"><span class="num">05</span> Seções Comportamentais</div>
    ${[
      { t: 'Emoções', c: p.emocoes, k: 'D' },
      { t: 'Medos', c: p.medos, k: 'D' },
      { t: 'Uso Excessivo de', c: p.uso_excessivo, k: 'I' },
      { t: 'Objetivos', c: p.objetivos, k: 'S' },
      { t: 'Julga Outros Por', c: p.julga_outros, k: 'C' },
      { t: 'Influencia Outros Por', c: p.influencia_outros, k: 'D' },
      { t: 'Estilo de Trabalho', c: p.estilo_trabalho, k: 'I' },
      { t: 'Ambiente Ideal', c: p.ambiente_ideal, k: 'S' },
      { t: 'Valores para a Empresa', c: p.valores_empresa, k: 'C' },
      { t: 'Aumenta Sua Eficácia Se', c: p.eficacia, k: 'D' },
      { t: 'Atuação Sob Pressão', c: p.pressao, k: 'D' },
      { t: 'Perfil de Liderança', c: p.lideranca, k: 'I' },
      { t: 'Perfil de Subordinação', c: p.subordinacao, k: 'S' }
    ].map(item => `
      <div class="card" style="margin-bottom:14px">
        <div class="card-title" style="color:var(--${item.k})">${item.t}</div>
        <p>${item.c}</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <div class="section-title"><span class="num">06</span> Pontos Fortes e Atenção</div>
    <div class="points-grid">
      <div class="points-card">
        <h3 style="color:var(--S)">✦ Pontos Fortes</h3>
        <ul>${p.fortes.map(f => `<li><span style="color:var(--S)">▸</span>${f}</li>`).join('')}</ul>
      </div>
      <div class="points-card">
        <h3 style="color:var(--D)">⚠ Pontos de Atenção</h3>
        <ul>${p.atencao.map(a => `<li><span style="color:var(--D)">▸</span>${a}</li>`).join('')}</ul>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title"><span class="num">07</span> Ações Práticas</div>
    <div class="acao">
      <div class="acao-num">01</div>
      <div class="acao-body"><h3>Focar em Inteligência Emocional</h3><p>${p.eficacia}</p></div>
    </div>
    <div class="acao">
      <div class="acao-num">02</div>
      <div class="acao-body"><h3>Aprimorar Delegação</h3><p>Praticar a delegação de tarefas técnicas para focar em estratégia e resultados de alto nível.</p></div>
    </div>
    <div class="acao">
      <div class="acao-num">03</div>
      <div class="acao-body"><h3>Comunicação Adaptativa</h3><p>Adaptar o tom de voz e a assertividade conforme o perfil do interlocutor para evitar atritos.</p></div>
    </div>
  </div>
</div>

<div class="footer">Relatório DISC — ${candidato.nome} · Metodologia Comportamental DISC · Confidencial</div>
</body>
</html>`;

  const printWindow = window.open('', '_blank');
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  setTimeout(() => { printWindow.print(); }, 500);
}
