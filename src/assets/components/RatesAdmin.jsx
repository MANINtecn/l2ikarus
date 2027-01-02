import { useEffect, useState } from 'react'

/**
 * Aba RATES do painel admin: XP, nivel maximo, adena e drop do L2 Ikarus Web. Vale na hora, sem
 * reiniciar. Quem guarda os valores e' o servidor do jogo (ver api/_rates.js).
 */

const inputStyle = {
  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)',
  color: '#fff', padding: '0.65rem 0.8rem', borderRadius: '6px', fontSize: '0.85rem', outline: 'none', colorScheme: 'dark', width: '130px',
}
const tituloStyle = { fontSize: '0.62rem', color: 'var(--gold)', letterSpacing: '3px', margin: '0 0 1rem' }
const notaStyle = { fontSize: '0.72rem', color: 'var(--text-mute)', margin: 0, lineHeight: 1.5 }
const painelStyle = { padding: '1.4rem', marginBottom: '1.2rem' }
const botao = (cor) => ({
  background: `rgba(${cor},0.12)`, border: `1px solid rgba(${cor},0.45)`, color: `rgb(${cor})`,
  padding: '0.65rem 1.2rem', borderRadius: '6px', fontSize: '0.68rem', letterSpacing: '2px', cursor: 'pointer',
})
const OURO = '197,160,89', CINZA = '170,170,180'

// so' os que o jogo ja' usa; SP, spoil, quest e karma existem no servidor mas ainda nao mudam nada
const GRUPOS = [
  ['EXPERIÊNCIA', [
    ['RateXp', 'XP dos mobs', 'XP do mob no L2 x este valor.'],
    ['RatePartyXp', 'XP em grupo', 'Multiplica o XP dividido no grupo.'],
    ['MaxLevel', 'Nível máximo', 'De 1 a 99.'],
  ]],
  ['DROP', [
    ['RateDropAdena', 'Adena', 'Adena do mob x este valor. É baixa de propósito: a renda vem dos espólios.'],
    ['RateDropItems', 'Drop dos mobs comuns', 'Chance dos espólios x este valor.'],
    ['RateRaidDropItems', 'Drop dos chefes', 'Chance do drop dos chefes x este valor (inclui o Kracha).'],
  ]],
  ['ALCANCE', [
    ['AlcanceArco', 'Alcance dos arqueiros (%)', '100 = igual ao L2 original (arco = 25 m no jogo). Vale para o tiro e as skills de arco. De 30 a 150.'],
    ['AlcanceMagia', 'Alcance dos magos (%)', '100 = igual ao L2 original (Wind Strike = 30 m no jogo). Vale para toda skill lançada de longe. De 30 a 150.'],
  ]],
  ['COMBATE', [
    ['ReNoS', 'Andar de ré no S', 'Ligado: no PC, com a mira presa, o S recua de frente para o inimigo. Desligado: o personagem vira e corre. Celular e câmera isométrica não mudam.'],
  ]],
]
const CAMPOS = GRUPOS.flatMap(([, l]) => l.map(([k]) => k))
const LIMITE = { MaxLevel: [1, 99], AlcanceArco: [30, 150], AlcanceMagia: [30, 150], ReNoS: [0, 1] }
const CHAVE = { ReNoS: true }      // liga e desliga (1 ou 0) em vez de número
const limite = (k) => LIMITE[k] || [0, 10000]
const numero = (v) => (String(v).trim() === '' ? NaN : Number(v))

export default function RatesAdmin() {
  const [dados, setDados] = useState(null)
  const [form, setForm] = useState({})
  const [falha, setFalha] = useState('')
  const [msg, setMsg] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const receber = (d) => {
    setDados(d)
    setForm(Object.fromEntries(CAMPOS.map((k) => [k, String(d.rates[k] ?? '')])))
  }

  const carregar = async () => {
    setFalha('')
    try {
      const r = await fetch('/api/admin/rates')
      const d = await r.json().catch(() => ({}))
      if (!r.ok || !d.rates) return setFalha(d.error || 'Não consegui ler os rates.')
      receber(d)
    } catch {
      setFalha('Sem conexão com o site.')
    }
  }

  useEffect(() => { carregar() }, [])

  if (!dados) {
    return (
      <div className="glass-panel" style={painelStyle}>
        <p style={notaStyle}>{falha || 'Carregando...'}</p>
        {falha && <button onClick={carregar} style={{ ...botao(OURO), marginTop: '1rem' }}>TENTAR DE NOVO</button>}
      </div>
    )
  }

  const { rates, padrao = {}, historico = [] } = dados
  const mudou = CAMPOS.filter((k) => k in rates && numero(form[k]) !== rates[k])
  const invalido = mudou.some((k) => !Number.isFinite(numero(form[k])) || numero(form[k]) < limite(k)[0] || numero(form[k]) > limite(k)[1])

  const salvar = async () => {
    if (!window.confirm(`Mudar agora para todos os jogadores?\n\n${mudou.map((k) => `${k}: ${rates[k]} → ${numero(form[k])}`).join('\n')}`)) return
    setEnviando(true)
    setMsg({ tipo: 'espera', txt: 'Salvando...' })
    try {
      const r = await fetch('/api/admin/rates', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rates: Object.fromEntries(mudou.map((k) => [k, numero(form[k])])) }),
      })
      const d = await r.json().catch(() => ({}))
      if (r.ok && d.rates) {
        receber(d)
        setMsg({ tipo: 'ok', txt: 'Salvo. Já vale no jogo.' })
      } else setMsg({ tipo: 'erro', txt: d.error || 'Não salvou.' })
    } catch {
      setMsg({ tipo: 'erro', txt: 'Sem conexão com o site.' })
    }
    setEnviando(false)
  }

  return (
    <div style={{ maxWidth: '820px' }}>
      {GRUPOS.map(([titulo, linhas]) => (
        <div key={titulo} className="glass-panel" style={painelStyle}>
          <p style={tituloStyle}>{titulo}</p>
          {linhas.filter(([k]) => k in rates).map(([k, nome, nota]) => (
            <label key={k} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
              <span style={{ flex: '1 1 260px' }}>
                <span style={{ color: '#fff', fontSize: '0.9rem' }}>{nome}</span>
                <span style={{ ...notaStyle, display: 'block' }}>{k} · {nota} Padrão: {CHAVE[k] ? (padrao[k] ? 'ligado' : 'desligado') : padrao[k]}.</span>
              </span>
              {CHAVE[k] ? (
                <select value={form[k]} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setMsg(null) }}
                  style={{ ...inputStyle, borderColor: mudou.includes(k) ? 'var(--gold)' : 'rgba(255,255,255,0.12)' }}>
                  <option value="1" style={{ color: '#000' }}>Ligado</option>
                  <option value="0" style={{ color: '#000' }}>Desligado</option>
                </select>
              ) : (
              <input
                type="number" min={limite(k)[0]} max={limite(k)[1]} step={k === 'MaxLevel' ? 1 : 'any'}
                value={form[k]} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setMsg(null) }}
                style={{ ...inputStyle, borderColor: mudou.includes(k) ? 'var(--gold)' : 'rgba(255,255,255,0.12)' }}
              />
              )}
            </label>
          ))}
        </div>
      ))}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem', alignItems: 'center', marginBottom: '1.2rem' }}>
        <button disabled={enviando || invalido || !mudou.length} onClick={salvar} style={{ ...botao(OURO), opacity: enviando || invalido || !mudou.length ? 0.4 : 1 }}>
          SALVAR{mudou.length ? ` (${mudou.length})` : ''}
        </button>
        <button disabled={enviando} onClick={() => { setForm(Object.fromEntries(CAMPOS.map((k) => [k, String(padrao[k] ?? '')]))); setMsg(null) }} style={botao(CINZA)}>VOLTAR AO PADRÃO</button>
        {invalido && <span style={{ ...notaStyle, color: '#ff6b6b' }}>Há um valor fora do limite do campo.</span>}
        {msg && <span role="status" style={{ ...notaStyle, color: msg.tipo === 'erro' ? '#ff6b6b' : msg.tipo === 'ok' ? '#4ade80' : 'var(--text-mute)' }}>{msg.txt}</span>}
      </div>

      <div className="glass-panel" style={painelStyle}>
        <p style={tituloStyle}>HISTÓRICO</p>
        {historico.length === 0 && <p style={notaStyle}>Nenhuma mudança ainda.</p>}
        {historico.map((l, i) => {
          const [quando, ...resto] = l.split(' ')
          return <p key={i} style={{ ...notaStyle, marginBottom: '0.3rem' }}>{new Date(quando).toLocaleString('pt-BR')} · {resto.join(' ')}</p>
        })}
      </div>
    </div>
  )
}
