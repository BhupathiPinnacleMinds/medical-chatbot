import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import Chatbot from './components/Chatbot'
import './styles.css'
import clinic from './clinicConfig'

document.documentElement.style.setProperty('--primary', clinic.primaryColor)
document.title = `${clinic.name} | Appointments and patient support`

const root = createRoot(document.getElementById('root'))
root.render(
	<>
		<App />
		<Chatbot />
	</>
)
