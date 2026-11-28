import React from 'react'
import Home from './pages/Home'
import { useEffect } from 'react'
import getCurrentUser from './features/getCurrentUser'
import { authErrorMessage } from './features/authError'
import { useDispatch } from 'react-redux'
import { setUserdata } from './redux/userSlice'
function App() {

  const dispatch = useDispatch()
  const [authChecked, setAuthChecked] = React.useState(false)
  const [sessionError, setSessionError] = React.useState("")
  useEffect(() => {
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
    return <div className="h-screen flex items-center justify-center bg-[#0d0f14] text-sm text-slate-400">Checking your session. This may take a moment while the service starts.</div>
  }

  return (
    <>
      <Home sessionError={sessionError} />
    </>
  )
}

export default App
