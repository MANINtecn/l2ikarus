import crypto from 'crypto'

// Siege do castelo de Dion pelo painel admin do site. O site NAO guarda nada: pergunta e manda
// no servidor do jogo (servidor a servidor), com um passe assinado de escopo 'siege' (GAME_SSO_SECRET,
// o mesmo do botao Jogar), vale 1 minuto e e' de uso unico. So' chega aqui quem passou no requireAdmin.

export const JOGO = () => process.env.GAME_API_URL || 'https://play.isblade.tecx.pro'
const ACOES = ['iniciar', 'encerrar', 'agendar', 'cancelar', 'config', 'cla_nivel', 'devolver']

export function passe(segredo, escopo) {
  const corpo = Buffer.from(JSON.stringify({
    sub: 'painel_site', esc: escopo,
    exp: Math.floor(Date.now() / 1000) + 60,
    n: crypto.randomBytes(16).toString('hex'),
  })).toString('base64url')
  return `${corpo}.${crypto.createHmac('sha256', segredo).update(corpo).digest('base64url')}`
}

// GET = estado atual; POST { acao, ... } = comando
export async function painelSiege(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Método inválido' })
  const segredo = process.env.GAME_SSO_SECRET
  if (!segredo) return res.status(503).json({ error: 'Falta a variável GAME_SSO_SECRET no site.' })

  const envio = { ticket: passe(segredo, 'siege') }
  if (req.method === 'POST') {
    const b = req.body || {}
    if (!ACOES.includes(b.acao)) return res.status(400).json({ error: 'Ação inválida' })
    Object.assign(envio, { acao: b.acao, quando: b.quando, semanal: b.semanal, minMembros: b.minMembros, duracaoMin: b.duracaoMin, dropChance: b.dropChance, fechaHoras: b.fechaHoras, claSiege: b.claSiege, claJuntos: b.claJuntos, claNv1: b.claNv1, claNv2: b.claNv2, claNv3: b.claNv3, obraVida: b.obraVida, guardaPct: b.guardaPct, seloSeg: b.seloSeg, cla: b.cla, nivel: b.nivel })
  }

  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 8000)
  try {
    const r = await fetch(JOGO() + '/api/admin/siege-site', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(envio), signal: ctl.signal,
    })
    const d = await r.json().catch(() => ({}))
    // 401/404 do servidor do jogo viram 502: um 401 aqui pareceria sessao vencida do painel
    if (r.status === 401) return res.status(502).json({ error: 'O servidor do jogo recusou o passe. Confira se a chave do site é a mesma da VPS.' })
    if (r.status === 404 || !d.estado) return res.status(502).json({ error: d.erro || 'O servidor do jogo ainda não tem a siege pelo site (aguarde a atualização).' })
    return res.status(r.ok ? 200 : 400).json({ estado: d.estado, error: d.erro })
  } catch {
    return res.status(502).json({ error: 'Servidor do jogo fora do ar no momento.' })
  } finally {
    clearTimeout(t)
  }
}
