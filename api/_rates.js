import { JOGO, passe } from './_siege.js'

// Rates do L2 Ikarus Web (XP, adena, drop, nivel maximo) pelo painel admin do site. Mesmo caminho da
// siege: o site nao guarda nada, so' pergunta e manda no servidor do jogo com um passe de escopo 'rates'.
// So' chega aqui quem passou no requireAdmin. Os limites de cada campo sao conferidos no servidor do jogo.

// GET = valores atuais; POST { rates: { RateXp: 3, ... } } = muda na hora
export async function painelRates(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Método inválido' })
  const segredo = process.env.GAME_SSO_SECRET
  if (!segredo) return res.status(503).json({ error: 'Falta a variável GAME_SSO_SECRET no site.' })

  const envio = { ticket: passe(segredo, 'rates') }
  if (req.method === 'POST') {
    const rates = req.body?.rates
    const ok = rates && typeof rates === 'object' && !Array.isArray(rates) && Object.keys(rates).length > 0
      && Object.values(rates).every((v) => typeof v === 'number' && Number.isFinite(v))
    if (!ok) return res.status(400).json({ error: 'Valores inválidos' })
    envio.rates = rates
  }

  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 8000)
  try {
    const r = await fetch(JOGO() + '/api/admin/rates-site', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(envio), signal: ctl.signal,
    })
    const d = await r.json().catch(() => ({}))
    // 401/404 do servidor do jogo viram 502: um 401 aqui pareceria sessao vencida do painel
    if (r.status === 401) return res.status(502).json({ error: 'O servidor do jogo recusou o passe. Confira se a chave do site é a mesma da VPS.' })
    if (r.status === 404 || !d.rates) return res.status(502).json({ error: d.erro || 'O servidor do jogo ainda não tem os rates pelo site (aguarde a atualização).' })
    return res.status(r.ok ? 200 : 400).json({ rates: d.rates, padrao: d.padrao, historico: d.historico, error: d.erro })
  } catch {
    return res.status(502).json({ error: 'Servidor do jogo fora do ar no momento.' })
  } finally {
    clearTimeout(t)
  }
}
