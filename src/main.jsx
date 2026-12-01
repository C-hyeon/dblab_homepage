import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import AuthProvider from './context/AuthProvider'
// Pretendard 가변 폰트: 화면에 쓰인 글자 묶음(서브셋)만 내려받아 로딩이 가볍습니다.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './styles/globals.scss'
import './styles/ui.scss'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
