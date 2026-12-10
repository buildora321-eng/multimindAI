import React from 'react'
import Home from './pages/Home'
import { useEffect } from 'react'
import getCurrentUser from './features/getCurrentUser'
import { authErrorMessage } from './features/authError'
import { useDispatch } from 'react-redux'
import { setUserdata } from './redux/userSlice'
import api from '../utils/axios'
import { LogoMark } from './components/Logo'
function App() {

  const dispatch = useDispatch()
  const [authChecked, setAuthChecked] = React.useState(false)
  const [sessionError, setSessionError] = React.useState("")
  useEffect(() => {
    // Start waking every backend service (and Buildora) at once. Fire-and-forget:
    // the session check below already retries while services come up.
    api.get("/api/wake").catch(() => {})

    const getUser = async () => {
      try {
        const data = await getCurrentUser()
        dispatch(setUserdata(data))
      } catch (error) {
        setSessionError(authErrorMessage(error, "Couldn\u2019t check your session. You can try signing in again."))
      } finally {
        setAuthChecked(true)
      }
    }
    getUser()
  }, [dispatch])


  if (!authChecked) {
    return (
      <div role="status" className="ambient h-dvh flex flex-col items-center justify-center gap-5 bg-canvas px-6 text-center">
        <span className="relative flex">
          <span aria-hidden="true" className="absolute inset-0 rounded-2xl bg-indigo-500/40 blur-xl motion-safe:animate-pulse" />
          <LogoMark size={56} className="relative rounded-2xl" />
        </span>
        <div>
          <p className="text-base font-semibold tracking-tight text-ink">Waking up MultimindAI</p>
          <p className="mt-1 max-w-xs text-sm text-ink-soft">The first visit after a quiet period can take up to a minute.</p>
        </div>
        <span aria-hidden="true" className="h-1 w-40 overflow-hidden rounded-full bg-ink/[0.08]">
          <span className="brand-gradient block h-full w-1/3 rounded-full motion-safe:animate-[mm-load_1.4s_ease-in-out_infinite]" />
        </span>
      </div>
    )
  }

  return (
    <>
      <Home sessionError={sessionError} />
    </>
  )
}

export default App
