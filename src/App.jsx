import { useState, useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './index.css'
import BetaBanner, { BANNER_HEIGHT } from './assets/components/BetaBanner'
import Footer from './assets/components/Footer'
import RegisterModal from './assets/components/RegisterModal'
import HeroRede from './assets/components/HeroRede'
import FeaturesTerminal from './assets/components/FeaturesTerminal'
import Comunidade from './assets/components/Comunidade'
import PaginaServidor from './assets/components/PaginaServidor'
import PaginaSandbox from './assets/components/PaginaSandbox'
import PaginaIkarusWeb from './assets/components/PaginaIkarusWeb'
import PainelIkarusWeb from './assets/components/PainelIkarusWeb'
import CadastroIkarusWeb from './assets/components/CadastroIkarusWeb'
import { entrarNoJogo } from './config/jogar'
import InterludeInfo from './assets/components/InterludeInfo'
import DonateTerminal from './assets/components/DonateTerminal'
import AdminPanel from './assets/components/AdminPanel'
import PlayerPanel from './assets/components/PlayerPanel'

gsap.registerPlugin(ScrollTrigger)

function App() {
  const [isRegisterOpen, setIsRegisterOpen] = useState(false)
  const [isLoginOpen, setIsLoginOpen] = useState(false)
  // IKARUS 2026-09-03: Preloader removido — a home entra direto, sem os 2,5s de espera.
  const [loading] = useState(false)
  const [essenceOpen, setEssenceOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  // IKARUS 2026-07-15: banner "BETA TESTE ABERTO" desativado a pedido do usuario
  // (topo do site poluido). Trocar pra useState(true) pra reativar.
  const [bannerVisible, setBannerVisible] = useState(false)
  const [adminUser, setAdminUser] = useState(null)
  const [playerData, setPlayerData] = useState(null)
  const [googleData, setGoogleData] = useState(null)
  const [loginForm, setLoginForm] = useState({ login: '', password: '' })
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  // /sandbox: qual painel esta aberto por cima da pagina ('jogador' | 'admin' | null)
  const [painelSandbox, setPainelSandbox] = useState(null)
  const containerRef = useRef(null)

  // Rota simples via History API. IKARUS 2026-10-19: '/' e' a pagina do Lineage II Sandbox
  // (a home nova; '/sandbox' abre a mesma). A home antiga da rede, com os cards de todos os
  // servidores, virou a Central de Jogos em '/jogos'. Poucas rotas: nao justifica um router.
  const [rota, setRota] = useState(window.location.pathname)
  useEffect(() => {
    const aoVoltar = () => setRota(window.location.pathname)
    window.addEventListener('popstate', aoVoltar)
    return () => window.removeEventListener('popstate', aoVoltar)
  }, [])
  const irPara = (destino) => {
    window.history.pushState({}, '', destino)
    setRota(destino)
  }
  const slugServidor = { '/interlude': 'interlude', '/300x': '300x', '/mu': 'mu' }[rota]
  const ehCentral = rota === '/jogos'
  // qualquer outra rota (/, /sandbox, /r/<slug> antes de limpar a URL) cai na home nova
  const ehHome = !slugServidor && !ehCentral
  // IKARUS 2026-11-16: a home ('/') passa a ser o L2 Ikarus Web (hack and slash).
  // O Sandbox continua em '/sandbox', sem link na home.
  const ehSandbox = rota.replace(/\/+$/, '') === '/sandbox'

  useEffect(() => {
    // Verifica sessão admin
    fetch('/api/auth/me').then(r => r.json()).then(d => {
      if (d.authenticated) setAdminUser(d.user)
    }).catch(() => {})

    // Verifica sessão jogador
    // ?jogar=1: veio do jogo sem estar logado nele. Logado no site -> abre a central na lista de jogos (quem escolhe entrar e' a pessoa); senao -> login.
    // &sair=1: a pessoa saiu da conta dentro do jogo -> encerra a sessao do site tambem e abre o login, para poder entrar com outra conta.
    // ikw.painel (sessionStorage): acabou de criar conta -> abre a central (aba Jogos).
    const busca = new URLSearchParams(window.location.search)
    const querJogar = busca.get('jogar') === '1', querSair = busca.get('sair') === '1'
    if (querJogar) window.history.replaceState({}, '', '/')
    const saida = querSair ? fetch('/api/player/logout').catch(() => {}) : Promise.resolve()
    saida.then(() => fetch('/api/player/me')).then(r => r.json()).then(d => {
      if (d.authenticated) {
        setPlayerData(d)
        let abrir = false
        try { abrir = sessionStorage.getItem('ikw.painel') === '1'; sessionStorage.removeItem('ikw.painel') } catch {}
        if (querJogar || abrir) setPainelSandbox('jogador')
      } else if (querJogar) setIsLoginOpen(true)
    }).catch(() => { if (querJogar) setIsLoginOpen(true) })

    // Link de afiliado/streamer: /r/<slug> -> guarda no localStorage por 30 dias (first-touch)
    const refMatch = window.location.pathname.match(/^\/r\/([a-zA-Z0-9_-]{2,32})\/?$/)
    if (refMatch) {
      try {
        const existing = JSON.parse(localStorage.getItem('ref') || 'null')
        // first-touch: so grava se nao houver um valido ainda
        if (!existing || !existing.exp || existing.exp < Date.now()) {
          localStorage.setItem('ref', JSON.stringify({ slug: refMatch[1].toLowerCase(), exp: Date.now() + 30 * 86400000 }))
        }
      } catch {}
      window.history.replaceState({}, '', '/')
    }

    const params = new URLSearchParams(window.location.search)

    if (params.get('google_data')) {
      try {
        const data = JSON.parse(atob(params.get('google_data').replace(/-/g, '+').replace(/_/g, '/')))
        setGoogleData(data)
        setIsRegisterOpen(true)
      } catch {}
      window.history.replaceState({}, '', '/')
    }
    if (params.get('reg_error')) {
      setIsRegisterOpen(true)
      window.history.replaceState({}, '', '/')
    }
    if (params.get('register') === '1') {
      setIsRegisterOpen(true)
      window.history.replaceState({}, '', '/')
    }
    if (params.get('admin') === '1') {
      fetch('/api/auth/me').then(r => r.json()).then(d => {
        if (d.authenticated) {
          setAdminUser(d.user)
          // voltou do login Google (TECX SOFTHOUSE): na home nova o painel abre direto
          setPainelSandbox('admin')
        }
      })
      window.history.replaceState({}, '', '/')
    }
  }, [])

  useEffect(() => {
    if (loading || !containerRef.current) return
    const sections = containerRef.current.querySelectorAll('section')
    sections.forEach((section) => {
      gsap.to(section, {
        scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: true },
        scale: 0.8, opacity: 0.1, ease: 'none',
      })
    })
    return () => ScrollTrigger.getAll().forEach(t => t.kill())
  }, [loading])

  // "Jogar agora" da home: logado -> passe -> jogo (atalho); sem login -> entrar e depois a central (aba Jogos)
  const jogar = async () => {
    if (!playerData) { setIsLoginOpen(true); return }
    const r = await entrarNoJogo()
    if (r === 'login') { setPlayerData(null); setIsLoginOpen(true) }
    else if (r) setPainelSandbox('jogador')
  }

  const handlePlayerLogin = async (e) => {
    e.preventDefault()
    setLoginError('')
    setLoginLoading(true)
    try {
      const res = await fetch('/api/player/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm),
      })
      const data = await res.json()
      if (!res.ok) return setLoginError(data.error || 'Erro ao conectar')
      // Busca dados completos após login
      const me = await fetch('/api/player/me').then(r => r.json())
      if (me.authenticated) {
        setPlayerData(me)
        setIsLoginOpen(false)
        if (ehHome) setPainelSandbox('jogador')
        setLoginForm({ login: '', password: '' })
      }
    } catch {
      setLoginError('Erro de conexão. Tente novamente.')
    } finally {
      setLoginLoading(false)
    }
  }

  return (
    <main style={{ position: 'relative', background: '#050508', minHeight: '100vh' }}>

      {!loading && slugServidor && (
        <PaginaServidor
          slug={slugServidor}
          onVoltar={(e) => { e.preventDefault(); irPara('/jogos') }}
        />
      )}

      {!loading && ehHome && !ehSandbox && (
        <PaginaIkarusWeb
          jogador={playerData}
          admin={adminUser}
          onEntrar={() => setIsLoginOpen(true)}
          onCriarConta={() => setIsRegisterOpen(true)}
          onAbrirConta={() => setPainelSandbox('jogador')}
          onAbrirAdmin={() => setPainelSandbox('admin')}
          onJogar={jogar}
        />
      )}

      {!loading && ehHome && ehSandbox && (
        <PaginaSandbox
          onVoltar={(e) => { e.preventDefault(); irPara('/jogos') }}
          jogador={playerData}
          admin={adminUser}
          onEntrar={() => setIsLoginOpen(true)}
          onCriarConta={() => setIsRegisterOpen(true)}
          onAbrirConta={() => setPainelSandbox('jogador')}
          onAbrirAdmin={() => setPainelSandbox('admin')}
        />
      )}

      {/* na home nova os paineis so' abrem quando a pessoa pede (na Central de Jogos abrem sozinhos apos o login) */}
      {!loading && ehHome && !ehSandbox && painelSandbox === 'jogador' && playerData && (
        <PainelIkarusWeb
          data={playerData}
          onLogout={() => { window.location.href = '/api/player/logout' }}
          onFechar={() => setPainelSandbox(null)}
        />
      )}
      {!loading && ehHome && ehSandbox && painelSandbox === 'jogador' && playerData && (
        <PlayerPanel
          data={playerData}
          onLogout={() => { window.location.href = '/api/player/logout' }}
          onFechar={() => setPainelSandbox(null)}
        />
      )}
      {!loading && ehHome && painelSandbox === 'admin' && adminUser && (
        <AdminPanel
          user={adminUser}
          onLogout={() => { window.location.href = '/api/auth/logout' }}
          onFechar={() => setPainelSandbox(null)}
        />
      )}

      {!loading && ehCentral && (
        <>
          {bannerVisible && <BetaBanner onDismiss={() => setBannerVisible(false)} />}
          {/* IKARUS 2026-09-03: home da REDE (direcao Portais). Substituiu o Hero3D,
              que era de um servidor so'. O Hero3D continua no repo — se precisar
              voltar, e' trocar HeroRede por ele aqui. */}
          <HeroRede
            onRegisterClick={() => setIsRegisterOpen(true)}
            onLoginClick={() => setIsLoginOpen(true)}
            onAbrirServidor={irPara}
          />

          <div ref={containerRef} className="scroll-content-container" style={{ position: 'relative', zIndex: 5, background: 'transparent' }}>
            {/* IKARUS 2026-07-16: divider removido daqui — como o hero e fixed, essa linha
                rolava POR CIMA das imagens dos ServerCards durante a transicao de scroll */}
            {/* IKARUS 2026: INFO do Interlude (rates, enchant por ancora, farm rotativo,
                bosses solo, nobless/3o job retail, base+sub+simulador). Aparece ao clicar
                "INFO" no card do Interlude. */}
            {infoOpen && <InterludeInfo onClose={() => setInfoOpen(false)} />}

            {/* IKARUS 2026: conteudo do ESSENCE (loja/start packs/download) so aparece ao
                clicar "VER CONTEUDO" no card do Essence — antes poluia/atravessava a tela. */}
            {essenceOpen && (
              <div id="essence-content" style={{ scrollMarginTop: '80px' }}>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  maxWidth: 1200, margin: '0 auto', padding: '1.2rem 1.5rem 0',
                }}>
                  <span className="cinzel" style={{ color: '#60a5fa', fontSize: '0.85rem', letterSpacing: '2px' }}>
                    CONTEÚDO · ESSENCE
                  </span>
                  <button
                    onClick={() => setEssenceOpen(false)}
                    className="btn btn-ghost"
                    style={{ padding: '0.4rem 0.9rem', fontSize: '0.6rem', letterSpacing: '1px' }}
                  >
                    FECHAR ×
                  </button>
                </div>
                <DonateTerminal />
                <FeaturesTerminal />
              </div>
            )}
            <Comunidade />
            <div className="section-divider" style={{ opacity: 0.1 }} />
            {/* Footer — TECX SOFTHOUSE redireciona para login admin */}
            <Footer onAdminClick={() => { window.location.href = '/api/auth/google' }} />
          </div>

          {/* PAINEL DO JOGADOR (após login) */}
          {playerData && (
            <PlayerPanel
              data={playerData}
              onLogout={() => { window.location.href = '/api/player/logout' }}
            />
          )}

          {/* PAINEL ADMIN (após OAuth Google) */}
          {adminUser && (
            <AdminPanel
              user={adminUser}
              onLogout={() => { window.location.href = '/api/auth/logout' }}
            />
          )}

          {/* VOTAÇÃO L2JBrasil — REMOVIDO 2026-07-15 a pedido do usuário (vai reativar
              depois em outro lugar do layout). NAO apagar, so comentado. */}
          {/* <div style={{
            position: 'fixed', bottom: '1.5rem', left: '1.5rem',
            zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
          }}>
            <span style={{
              background: 'rgba(197,160,89,0.15)', border: '1px solid rgba(197,160,89,0.4)',
              color: 'var(--gold)', fontSize: '0.55rem', fontWeight: '700',
              letterSpacing: '2px', padding: '3px 10px', borderRadius: '20px', whiteSpace: 'nowrap',
            }}>
              🏆 Vote e Ganhe Recompensas
            </span>
            <a href="https://top.l2jbrasil.com/index.php?a=in&u=ikaruslineagell" target="_blank" rel="noopener noreferrer"
              style={{ width: '200px', display: 'block', opacity: 0.9, transition: 'opacity 0.2s, transform 0.2s', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.5))' }}
              onMouseEnter={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'translateY(-2px)' }}
              onMouseLeave={e => { e.currentTarget.style.opacity = '0.9'; e.currentTarget.style.transform = 'translateY(0)' }}
            >
              <img src="https://top.l2jbrasil.com/button_l.php?u=ikaruslineagell&m=left" alt="Top L2JBrasil" referrerPolicy="no-referrer" style={{ width: '100%', display: 'block', borderRadius: '6px' }} />
            </a>
          </div> */}
        </>
      )}

      {/* cadastro e login do jogador: valem em qualquer pagina (home e /sandbox) */}
      {/* MODAL DE CADASTRO */}
      {/* na home nova o cadastro tem a cara do L2 Ikarus Web; nas legadas, o antigo */}
      <CadastroIkarusWeb
        isOpen={isRegisterOpen && ehHome && !ehSandbox}
        onClose={() => { setIsRegisterOpen(false); setGoogleData(null) }}
        googleData={googleData}
        onEntrar={() => setIsLoginOpen(true)}
      />
      <RegisterModal
        isOpen={isRegisterOpen && !(ehHome && !ehSandbox)}
        onClose={() => { setIsRegisterOpen(false); setGoogleData(null) }}
        googleData={googleData}
      />

      {/* MODAL DE LOGIN DO JOGADOR */}
      {/* login na home nova: mesma API, com a cara do L2 Ikarus Web */}
      {isLoginOpen && ehHome && !ehSandbox && (
        <div className="ikw ikp-modal" onClick={() => { setIsLoginOpen(false); setLoginError('') }}>
          <form className="ikp-modal-caixa ikp-login" onClick={e => e.stopPropagation()} onSubmit={handlePlayerLogin}>
            <h3>Entrar para jogar</h3>
            <p className="ikp-mudo">Jogue direto no navegador, no PC ou no celular, sem instalar nada. É a primeira vez? Crie sua conta, é grátis.</p>
            {loginError && <div className="ikp-erro">{loginError}</div>}
            <input className="ikp-campo" type="text" placeholder="Login" required autoComplete="username" autoFocus
              value={loginForm.login} onChange={e => setLoginForm({ ...loginForm, login: e.target.value })} />
            <input className="ikp-campo" type="password" placeholder="Senha" required autoComplete="current-password"
              value={loginForm.password} onChange={e => setLoginForm({ ...loginForm, password: e.target.value })} />
            <button type="submit" className="ikw-btn alto ikp-cheio" disabled={loginLoading}>
              {loginLoading ? 'Conectando...' : 'Entrar'}
            </button>
            <button type="button" className="ikw-btn fantasma alto ikp-cheio" onClick={() => { setIsLoginOpen(false); setLoginError(''); setIsRegisterOpen(true) }}>
              Criar conta grátis
            </button>
          </form>
        </div>
      )}

      {isLoginOpen && !(ehHome && !ehSandbox) && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 11000,
          background: 'rgba(2,2,3,0.98)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(40px)',
        }} onClick={() => { setIsLoginOpen(false); setLoginError('') }}>
          <div className="glass-panel" style={{
            padding: '3.5rem', width: '100%', maxWidth: '420px', textAlign: 'center',
            border: '1px solid rgba(197,160,89,0.3)',
            animation: 'fadeUp 0.6s cubic-bezier(0.2,1,0.3,1) forwards',
          }} onClick={e => e.stopPropagation()}>
            <div style={{ width: '40px', height: '2px', background: 'var(--gold)', margin: '0 auto 2rem' }} />
            <h2 className="cinzel" style={{ color: 'var(--gold)', marginBottom: '0.75rem', fontSize: '1.8rem' }}>PAINEL DO JOGADOR</h2>
            <p style={{ color: 'var(--text-mute)', fontSize: '0.75rem', letterSpacing: '2px', marginBottom: '2rem' }}>
              Acesse sua conta para gerenciar personagens.
            </p>

            {loginError && (
              <div style={{ background: 'rgba(255,68,68,0.1)', border: '1px solid rgba(255,68,68,0.3)', padding: '0.8rem', marginBottom: '1.5rem', color: '#ff4444', fontSize: '0.75rem' }}>
                {loginError}
              </div>
            )}

            <form onSubmit={handlePlayerLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
              <input
                type="text" placeholder="LOGIN" required
                value={loginForm.login}
                onChange={e => setLoginForm({ ...loginForm, login: e.target.value })}
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', padding: '1rem', color: '#fff', fontSize: '0.85rem', outline: 'none', borderRadius: '4px' }}
              />
              <input
                type="password" placeholder="SENHA" required
                value={loginForm.password}
                onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', padding: '1rem', color: '#fff', fontSize: '0.85rem', outline: 'none', borderRadius: '4px' }}
              />
              <button type="submit" className="btn btn-primary" disabled={loginLoading} style={{ width: '100%', padding: '1rem' }}>
                {loginLoading ? 'CONECTANDO...' : 'CONECTAR'}
              </button>
            </form>

            <button onClick={() => { setIsLoginOpen(false); setLoginError('') }}
              style={{ background: 'none', border: 'none', color: 'var(--text-mute)', fontSize: '0.7rem', cursor: 'pointer', letterSpacing: '2px' }}>
              CANCELAR
            </button>
          </div>
        </div>
      )}

    </main>
  )
}

export default App
