import React from 'react'
import Home from './pages/Home'
import { useEffect } from 'react'
import getCurrentUser from './features/getCurrentUser'
import { authErrorMessage } from './features/authError'
import { useDispatch } from 'react-redux'
import { setUserdata } from './redux/userSlice'
import api from '../utils/axios'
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
    return <div className="h-screen flex items-center justify-center bg-[#0d0f14] text-sm text-slate-400">Waking up MultimindAI. The first visit after a quiet period can take up to a minute.</div>
  }

  return (
    <>
      <Home sessionError={sessionError} />
    </>
  )
}

export default App
