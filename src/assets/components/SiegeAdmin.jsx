import { useEffect, useState } from 'react'

/**
 * Aba SIEGE do painel admin: castelo de Dion no L2 Ikarus Web. Iniciar, encerrar, agendar, cancelar
 * e mudar as regras. Quem guarda o estado e' o servidor do jogo (ver api/_siege.js).
 * Componente proprio: o AdminPanel ja' passa de 1000 linhas.
 */

const inputStyle = {
  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)',
  color: '#fff', padding: '0.65rem 0.8rem', borderRadius: '6px', fontSize: '0.85rem', outline: 'none', colorScheme: 'dark',
}
const labelStyle = { fontSize: '0.6rem', color: 'var(--text-mute)', letterSpacing: '2px', display: 'block', marginBottom: '0.4rem' }
const tituloStyle = { fontSize: '0.62rem', color: 'var(--gold)', letterSpacing: '3px', margin: '0 0 1rem' }
const notaStyle = { fontSize: '0.72rem', color: 'var(--text-mute)', margin: '0.5rem 0 0', lineHeight: 1.5 }
const painelStyle = { padding: '1.4rem', marginBottom: '1.2rem' }
const linhaStyle = { display: 'flex', flexWrap: 'wrap', gap: '0.8rem', alignItems: 'flex-end' }
const botao = (cor) => ({
  background: `rgba(${cor},0.12)`, border: `1px solid rgba(${cor},0.45)`, color: `rgb(${cor})`,
  padding: '0.65rem 1.2rem', borderRadius: '6px', fontSize: '0.68rem', letterSpacing: '2px', cursor: 'pointer',
})
const OURO = '197,160,89', VERMELHO = '255,90,90'

const dataTxt = (ms) => new Date(ms).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const paraCampo = (ms) => {
  const d = new Date(ms), p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
const proximoDomingo = () => {
  const d = new Date()
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7))
  d.setHours(18, 0, 0, 0)
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 7)
  return d.getTime()
}

export default function SiegeAdmin() {
  const [siege, setSiege] = useState(null)
  const [falha, setFalha] = useState('')
  const [msg, setMsg] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [form, setForm] = useState({ quando: '', semanal: true, minMembros: 5, duracaoMin: 120, dropChance: 2, fechaHoras: 42, claSiege: 4, claJuntos: 3, claNv1: 20000, claNv2: 100000, claNv3: 250000, obraVida: 100, guardaPct: 25, seloSeg: 180 })

  // preencher = copiar o que esta no servidor para os campos (so' na abertura e depois de salvar,
  // para a atualizacao automatica nao apagar o que se esta digitando)
  const receber = (e, preencher) => {
    setSiege(e)
    setFalha('')
    if (preencher) setForm({
      quando: paraCampo(e.agenda ? e.agenda.quando : proximoDomingo()),
      semanal: e.agenda ? e.agenda.semanal : true,
      minMembros: e.cfg.minMembros, duracaoMin: e.cfg.duracaoMin, dropChance: e.cfg.dropChance ?? 2, fechaHoras: e.cfg.fechaHoras ?? 42, claSiege: e.cfg.claSiege ?? 4, claJuntos: e.cfg.claJuntos ?? 3, claNv1: e.cfg.claNv1 ?? 20000, claNv2: e.cfg.claNv2 ?? 100000, claNv3: e.cfg.claNv3 ?? 250000, obraVida: e.cfg.obraVida ?? 100, guardaPct: e.cfg.guardaPct ?? 25, seloSeg: e.cfg.seloSeg ?? 180,
    })
  }

  const carregar = async (preencher) => {
    try {
      const r = await fetch('/api/admin/siege')
      const d = await r.json().catch(() => ({}))
      if (!r.ok || !d.estado) return setFalha(d.error || 'Não consegui ler a siege.')
      receber(d.estado, preencher)
    } catch {
      setFalha('Sem conexão com o site.')
    }
  }

  useEffect(() => {
    carregar(true)
    const t = setInterval(() => carregar(false), 15000)
    return () => clearInterval(t)
  }, [])

  const mandar = async (corpo, certo, pergunta) => {
    if (pergunta && !window.confirm(pergunta)) return
    setEnviando(true)
    setMsg({ tipo: 'espera', txt: 'Enviando...' })
    try {
      const r = await fetch('/api/admin/siege', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
      })
      const d = await r.json().catch(() => ({}))
      if (d.estado) receber(d.estado, r.ok)
      setMsg(r.ok ? { tipo: 'ok', txt: certo } : { tipo: 'erro', txt: d.error || 'Não deu certo.' })
    } catch {
      setMsg({ tipo: 'erro', txt: 'Sem conexão com o site.' })
    }
    setEnviando(false)
  }

  const agendar = () => {
    const quando = new Date(form.quando).getTime()
    if (!quando) return setMsg({ tipo: 'erro', txt: 'Escolha o dia e o horário.' })
    mandar({ acao: 'agendar', quando, semanal: form.semanal }, 'Siege agendada.')
  }

  if (!siege) {
    return (
      <div className="glass-panel" style={painelStyle}>
        <p style={{ ...notaStyle, margin: 0 }}>{falha || 'Carregando...'}</p>
        {falha && <button onClick={() => carregar(true)} style={{ ...botao(OURO), marginTop: '1rem' }}>TENTAR DE NOVO</button>}
      </div>
    )
  }

  const { andamento, agenda, cfg, dono, historico = [] } = siege
  const campo = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div style={{ maxWidth: '820px' }}>
      <div className="glass-panel" style={{ ...painelStyle, borderLeft: `3px solid ${andamento ? '#4ade80' : 'var(--gold)'}` }}>
        <p style={tituloStyle}>SIEGE · CASTELO DE DION</p>
        <p style={{ color: andamento ? '#4ade80' : '#fff', fontSize: '1.1rem', margin: 0 }}>
          {andamento ? `Em andamento. Termina ${dataTxt(andamento.fim)}.`
            : agenda ? `Agendada: ${dataTxt(agenda.quando)}${agenda.semanal ? ' (toda semana)' : ''}.`
              : 'Parada. Nenhuma siege agendada.'}
        </p>
        <p style={notaStyle}>
          Dono do castelo: {dono ? 'um clã' : 'o servidor'}
          {andamento && agenda ? ` · próxima: ${dataTxt(agenda.quando)}` : ''}
        </p>
        <div style={{ ...linhaStyle, marginTop: '1rem' }}>
          {andamento
            ? <button disabled={enviando} onClick={() => mandar({ acao: 'encerrar' }, 'Siege encerrada.', 'Encerrar a siege em andamento?')} style={botao(VERMELHO)}>ENCERRAR AGORA</button>
            : <button disabled={enviando} onClick={() => mandar({ acao: 'iniciar' }, 'Siege iniciada.', 'Iniciar a siege agora para todos os jogadores?')} style={botao(OURO)}>INICIAR AGORA</button>}
          {agenda && <button disabled={enviando} onClick={() => mandar({ acao: 'cancelar' }, 'Agendamento cancelado.', 'Cancelar o agendamento da siege?')} style={botao(VERMELHO)}>CANCELAR AGENDAMENTO</button>}
        </div>
        {msg && <p role="status" style={{ ...notaStyle, color: msg.tipo === 'erro' ? '#ff6b6b' : msg.tipo === 'ok' ? '#4ade80' : 'var(--text-mute)' }}>{msg.txt}</p>}
        {falha && <p style={{ ...notaStyle, color: '#ff6b6b' }}>{falha} Os dados acima podem estar velhos.</p>}
      </div>

      <div className="glass-panel" style={painelStyle}>
        <p style={tituloStyle}>AGENDAR</p>
        <div style={linhaStyle}>
          <label>
            <span style={labelStyle}>DIA E HORÁRIO (SEU RELÓGIO)</span>
            <input type="datetime-local" value={form.quando} onChange={campo('quando')} style={inputStyle} />
          </label>
          <label style={{ color: '#fff', fontSize: '0.8rem', display: 'flex', gap: '0.5rem', alignItems: 'center', paddingBottom: '0.65rem' }}>
            <input type="checkbox" checked={form.semanal} onChange={(e) => setForm({ ...form, semanal: e.target.checked })} />
            Repetir toda semana
          </label>
          <button disabled={enviando} onClick={agendar} style={botao(OURO)}>AGENDAR</button>
        </div>
      </div>

      <div className="glass-panel" style={painelStyle}>
        <p style={tituloStyle}>REGRAS</p>
        <div style={linhaStyle}>
          <label>
            <span style={labelStyle}>MÍNIMO DE MEMBROS (CLÃ + ALIADO)</span>
            <input type="number" min="1" max="35" value={form.minMembros} onChange={campo('minMembros')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>DURAÇÃO EM MINUTOS (L2: 120)</span>
            <input type="number" min="1" max="240" value={form.duracaoMin} onChange={campo('duracaoMin')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>CHANCE DA INSÍGNIA DO TRONO (%)</span>
            <input type="number" min="0" max="100" step="0.1" value={form.dropChance} onChange={campo('dropChance')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>ENTREGAS FECHAM (HORAS ANTES)</span>
            <input type="number" min="0" max="160" value={form.fechaHoras} onChange={campo('fechaHoras')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>NÍVEL DE CLÃ EXIGIDO</span>
            <input type="number" min="0" max="5" value={form.claSiege} onChange={campo('claSiege')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>MEMBROS JUNTOS NA TAREFA</span>
            <input type="number" min="1" max="20" value={form.claJuntos} onChange={campo('claJuntos')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>ADENA DO NÍVEL 1</span>
            <input type="number" min="0" max="100000000" value={form.claNv1} onChange={campo('claNv1')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>ADENA DO NÍVEL 2</span>
            <input type="number" min="0" max="100000000" value={form.claNv2} onChange={campo('claNv2')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>ADENA DO NÍVEL 3</span>
            <input type="number" min="0" max="100000000" value={form.claNv3} onChange={campo('claNv3')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>VIDA DOS PORTÕES E TORRES (% DA DO L2)</span>
            <input type="number" min="1" max="500" value={form.obraVida} onChange={campo('obraVida')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>GUARDAS DO CASTELO (% DOS ~360 DO L2)</span>
            <input type="number" min="0" max="100" value={form.guardaPct} onChange={campo('guardaPct')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <label>
            <span style={labelStyle}>SELO DO SOBERANO (SEGUNDOS, 180 = L2)</span>
            <input type="number" min="5" max="600" value={form.seloSeg} onChange={campo('seloSeg')} style={{ ...inputStyle, width: '200px' }} />
          </label>
          <button disabled={enviando} onClick={() => mandar({ acao: 'devolver' }, 'Castelo devolvido ao servidor.', 'Tirar o castelo do clã dono e devolver ao servidor?')} style={botao(VERMELHO)}>
            DEVOLVER O CASTELO AO SERVIDOR
          </button>
          <button disabled={enviando} onClick={() => mandar({ acao: 'config', minMembros: Number(form.minMembros), duracaoMin: Number(form.duracaoMin), dropChance: Number(form.dropChance), fechaHoras: Number(form.fechaHoras), claSiege: Number(form.claSiege), claJuntos: Number(form.claJuntos), claNv1: Number(form.claNv1), claNv2: Number(form.claNv2), claNv3: Number(form.claNv3), obraVida: Number(form.obraVida), guardaPct: Number(form.guardaPct), seloSeg: Number(form.seloSeg) }, 'Regras salvas.')} style={botao(OURO)}>SALVAR REGRAS</button>
        </div>
        <p style={notaStyle}>
          Valendo agora: mínimo {cfg.minMembros} membro(s) (clã + aliado), duração {cfg.duracaoMin} min, drop {cfg.dropChance}% em qualquer mob,
          entregas fecham {cfg.fechaHoras} h antes (42 = sexta à meia-noite para domingo 18h; 0 = só quando começar).
        </p>
      </div>

      {siege.clas && (
        <div className="glass-panel" style={painelStyle}>
          <p style={tituloStyle}>CLÃS DO SERVIDOR · {siege.clas.length}</p>
          {siege.clas.length === 0 && <p style={{ ...notaStyle, margin: 0 }}>Nenhum clã criado ainda.</p>}
          {siege.clas.map((c) => (
            <label key={c.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.8rem', margin: '0 0 0.6rem', color: '#fff', fontSize: '0.85rem' }}>
              <span style={{ flex: '1 1 260px' }}>{c.nome} [{c.sigla}] · líder {c.lider} · {c.membros} membro(s){c.alianca ? ` · aliança com ${c.alianca}` : ''} · reputação {c.rep}</span>
              <select disabled={enviando} value={c.nivel} onChange={(e) => mandar({ acao: 'cla_nivel', cla: c.id, nivel: Number(e.target.value) }, 'Nível do clã alterado.', `Colocar o clã ${c.nome} no nível ${e.target.value}?`)} style={{ ...inputStyle, width: '130px' }}>
                {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Nível {n}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}

      {siege.classificacao && (
        <div className="glass-panel" style={painelStyle}>
          <p style={tituloStyle}>CLÃS INSCRITOS · {siege.vagas} VAGAS</p>
          {siege.classificacao.length === 0 && <p style={{ ...notaStyle, margin: 0 }}>Nenhum clã entregou Insígnias ainda.</p>}
          {siege.classificacao.map((c, i) => (
            <p key={c.id} style={{ color: c.dentro ? '#4ade80' : '#fff', fontSize: '0.85rem', margin: '0 0 0.4rem' }}>
              {i + 1}. {c.nome} [{c.sigla}] · {c.total} Insígnias · {c.membros} membro(s) · {c.dentro ? 'dentro' : c.apto ? 'fora' : (c.nivel || 0) < (cfg.claSiege || 0) ? 'falta nível de clã' : 'faltam membros'}
            </p>
          ))}
        </div>
      )}

      {historico.length > 0 && (
        <div className="glass-panel" style={painelStyle}>
          <p style={tituloStyle}>HISTÓRICO</p>
          {historico.map((l, i) => {
            const [quando, ...resto] = l.split(' ')
            return <p key={i} style={{ ...notaStyle, margin: '0 0 0.3rem' }}>{new Date(quando).toLocaleString('pt-BR')} · {resto.join(' ')}</p>
          })}
        </div>
      )}
    </div>
  )
}
