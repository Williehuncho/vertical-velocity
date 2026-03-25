import React, { useState, useEffect, useRef } from 'react'
import GameCanvas from './components/GameCanvas'
import './App.css'

export default function App() {
  return (
    <div className="app">
      <GameCanvas />
    </div>
  )
}