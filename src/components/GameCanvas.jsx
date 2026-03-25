import React, { useEffect, useRef, useState } from 'react'
import '../styles/GameCanvas.css'

const SCREEN_WIDTH = 800
const SCREEN_HEIGHT = 600
const ROAD_WIDTH = 400
const ROAD_X = (SCREEN_WIDTH - ROAD_WIDTH) / 2
const LANE_COUNT = 4
const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT

const COLORS = {
  white: '#fff',
  black: '#000',
  gray: '#808080',
  darkGray: '#404040',
  road: '#282828',
  roadLine: '#ffff64',
  grass: '#228b22',
  playerBlue: '#1e90ff',
  enemyRed: '#dc143c',
  enemyGreen: '#22b14c',
  enemyYellow: '#ffc800',
}

class Car {
  constructor(x, y, lane, speed, isPlayer = false) {
    this.x = x
    this.y = y
    this.lane = lane
    this.speed = speed
    this.width = 35
    this.height = 50
    this.isPlayer = isPlayer
    
    if (isPlayer) {
      this.color = COLORS.playerBlue
    } else {
      const colors = [COLORS.enemyRed, COLORS.enemyGreen, COLORS.enemyYellow]
      this.color = colors[Math.floor(Math.random() * colors.length)]
    }
  }

  draw(ctx) {
    ctx.fillStyle = this.color
    ctx.fillRect(this.x, this.y, this.width, this.height)
    ctx.strokeStyle = COLORS.black
    ctx.lineWidth = 2
    ctx.strokeRect(this.x, this.y, this.width, this.height)

    const windowY = this.y + 5
    const windowHeight = 8
    const windowWidth = 8
    ctx.fillStyle = COLORS.gray
    ctx.fillRect(this.x + 5, windowY, windowWidth, windowHeight)
    ctx.fillRect(this.x + this.width - windowWidth - 5, windowY, windowWidth, windowHeight)

    if (this.isPlayer) {
      ctx.fillStyle = COLORS.white
      ctx.beginPath()
      ctx.arc(this.x + this.width / 2, this.y + 2, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  isOffscreen() {
    return this.y > SCREEN_HEIGHT
  }

  getRect() {
    return { x: this.x, y: this.y, width: this.width, height: this.height }
  }
}

class PlayerCar extends Car {
  constructor() {
    const startLane = Math.floor(LANE_COUNT / 2)
    const startX = ROAD_X + startLane * LANE_WIDTH + LANE_WIDTH / 2 - 17
    super(startX, SCREEN_HEIGHT - 80, startLane, 0, true)
    this.health = 100
    this.maxHealth = 100
  }

  update(keys) {
    let newLane = this.lane

    if ((keys['ArrowLeft'] || keys['a']) && this.lane > 0) {
      newLane = this.lane - 1
    }
    if ((keys['ArrowRight'] || keys['d']) && this.lane < LANE_COUNT - 1) {
      newLane = this.lane + 1
    }

    if (newLane !== this.lane) {
      this.lane = newLane
      this.x = ROAD_X + this.lane * LANE_WIDTH + LANE_WIDTH / 2 - this.width / 2
    }

    if (keys['ArrowUp'] || keys['w']) {
      this.speed = Math.min(this.speed + 0.3, 8)
    } else {
      this.speed = Math.max(this.speed - 0.2, 0)
    }
  }

  takeDamage(amount) {
    this.health -= amount
    return this.health <= 0
  }

  reset() {
    this.lane = Math.floor(LANE_COUNT / 2)
    this.x = ROAD_X + this.lane * LANE_WIDTH + LANE_WIDTH / 2 - this.width / 2
    this.y = SCREEN_HEIGHT - 80
    this.speed = 0
    this.health = this.maxHealth
  }
}

class EnemyCar extends Car {
  constructor(lane, initialY = 0) {
    const speed = Math.random() * 3 + 3
    const x = ROAD_X + lane * LANE_WIDTH + LANE_WIDTH / 2 - 17
    super(x, initialY, lane, speed, false)
  }

  update() {
    this.y += this.speed
  }
}

export default function GameCanvas() {
  const canvasRef = useRef(null)
  const [gameState, setGameState] = useState('playing') // 'playing', 'paused', 'gameOver'
  const [score, setScore] = useState(0)
  const [distance, setDistance] = useState(0)
  const [level, setLevel] = useState(1)
  
  const gameRef = useRef({
    player: new PlayerCar(),
    enemyCars: [],
    score: 0,
    distance: 0,
    time: 0,
    level: 1,
    spawnTimer: 0,
    baseSpawnRate: 120,
    spawnCooldowns: {},
    trackOffset: 0,
  })

  const keysRef = useRef({})

  useEffect(() => {
    gameRef.current.spawnCooldowns = {}
    for (let i = 0; i < LANE_COUNT; i++) {
      gameRef.current.spawnCooldowns[i] = 0
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e) => {
      keysRef.current[e.key] = true
      keysRef.current[e.key.toUpperCase()] = true
      keysRef.current[e.code] = true

      if (e.key === ' ') {
        e.preventDefault()
        if (gameState === 'gameOver') {
          resetGame()
        } else if (gameState === 'playing') {
          setGameState('paused')
        }
      } else if (e.key === 'p' || e.key === 'P') {
        if (gameState === 'paused') {
          setGameState('playing')
        }
      } else if (e.key === 'Escape') {
        resetGame()
      }
    }

    const handleKeyUp = (e) => {
      keysRef.current[e.key] = false
      keysRef.current[e.key.toUpperCase()] = false
      keysRef.current[e.code] = false
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [gameState])

  const resetGame = () => {
    gameRef.current.player.reset()
    gameRef.current.enemyCars = []
    gameRef.current.score = 0
    gameRef.current.distance = 0
    gameRef.current.time = 0
    gameRef.current.level = 1
    gameRef.current.spawnTimer = 0
    gameRef.current.trackOffset = 0
    setGameState('playing')
    setScore(0)
    setDistance(0)
    setLevel(1)
  }

  const spawnEnemy = () => {
    const lane = Math.floor(Math.random() * LANE_COUNT)
    if (gameRef.current.spawnCooldowns[lane] <= 0) {
      const enemy = new EnemyCar(lane, -60)
      gameRef.current.enemyCars.push(enemy)
      gameRef.current.spawnCooldowns[lane] = 30 + Math.random() * 40
    }
  }

  const checkCollisions = () => {
    const playerRect = gameRef.current.player.getRect()

    for (let i = gameRef.current.enemyCars.length - 1; i >= 0; i--) {
      const enemy = gameRef.current.enemyCars[i]
      const enemyRect = enemy.getRect()

      if (
        playerRect.x < enemyRect.x + enemyRect.width &&
        playerRect.x + playerRect.width > enemyRect.x &&
        playerRect.y < enemyRect.y + enemyRect.height &&
        playerRect.y + playerRect.height > enemyRect.y
      ) {
        if (gameRef.current.player.takeDamage(30)) {
          setGameState('gameOver')
        }
        gameRef.current.enemyCars.splice(i, 1)
      }
    }
  }

  const update = () => {
    if (gameState !== 'playing') return

    const game = gameRef.current
    const player = game.player

    player.update(keysRef.current)
    player.y -= player.speed
    game.distance += Math.floor(player.speed)
    game.score = Math.floor(game.distance / 10)
    game.level = 1 + Math.floor(game.score / 100)

    game.spawnTimer += 1
    const adjustedSpawnRate = Math.max(40, game.baseSpawnRate - game.level * 10)
    if (game.spawnTimer >= adjustedSpawnRate) {
      spawnEnemy()
      game.spawnTimer = 0
    }

    for (let i = 0; i < LANE_COUNT; i++) {
      if (game.spawnCooldowns[i] > 0) {
        game.spawnCooldowns[i] -= 1
      }
    }

    for (let enemy of game.enemyCars) {
      enemy.update()
    }

    game.enemyCars = game.enemyCars.filter((e) => !e.isOffscreen())

    checkCollisions()

    game.trackOffset += Math.floor(player.speed)

    setScore(game.score)
    setDistance(game.distance)
    setLevel(game.level)
  }

  const draw = (ctx) => {
    const game = gameRef.current

    ctx.fillStyle = COLORS.grass
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    ctx.fillStyle = COLORS.road
    ctx.fillRect(ROAD_X, 0, ROAD_WIDTH, SCREEN_HEIGHT)

    const lineOffset = game.trackOffset % 40
    ctx.strokeStyle = COLORS.roadLine
    ctx.lineWidth = 3
    let y = -lineOffset
    while (y < SCREEN_HEIGHT) {
      ctx.beginPath()
      ctx.moveTo(SCREEN_WIDTH / 2, y)
      ctx.lineTo(SCREEN_WIDTH / 2, y + 20)
      ctx.stroke()
      y += 40
    }

    ctx.strokeStyle = COLORS.roadLine
    ctx.lineWidth = 1
    for (let i = 1; i < LANE_COUNT; i++) {
      const x = ROAD_X + i * LANE_WIDTH
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, SCREEN_HEIGHT)
      ctx.stroke()
    }

    ctx.strokeStyle = COLORS.white
    ctx.lineWidth = 3
    ctx.strokeRect(ROAD_X, 0, 3, SCREEN_HEIGHT)
    ctx.strokeRect(ROAD_X + ROAD_WIDTH - 3, 0, 3, SCREEN_HEIGHT)

    game.player.draw(ctx)
    for (let enemy of game.enemyCars) {
      enemy.draw(ctx)
    }

    drawHUD(ctx)

    if (gameState === 'paused') {
      drawPaused(ctx)
    } else if (gameState === 'gameOver') {
      drawGameOver(ctx)
    }
  }

  const drawHUD = (ctx) => {
    ctx.fillStyle = COLORS.white
    ctx.font = 'bold 24px sans-serif'
    ctx.fillText(`Score: ${score}`, 15, 35)
    ctx.fillText(`Distance: ${distance}m`, 15, 65)
    ctx.fillText(`Level: ${level}`, 15, 95)

    const healthBarWidth = 200
    const healthBarHeight = 20
    const healthBarX = SCREEN_WIDTH - healthBarWidth - 15
    const healthBarY = 15

    ctx.strokeStyle = COLORS.darkGray
    ctx.lineWidth = 2
    ctx.strokeRect(healthBarX, healthBarY, healthBarWidth, healthBarHeight)

    const healthPercentage = gameRef.current.player.health / gameRef.current.player.maxHealth
    const currentWidth = healthBarWidth * healthPercentage
    let healthColor = COLORS.enemyGreen
    if (healthPercentage <= 0.5) healthColor = COLORS.enemyYellow
    if (healthPercentage <= 0.25) healthColor = COLORS.enemyRed

    ctx.fillStyle = healthColor
    ctx.fillRect(healthBarX + 1, healthBarY + 1, currentWidth - 2, healthBarHeight - 2)

    ctx.fillStyle = COLORS.white
    ctx.font = '24px sans-serif'
    ctx.fillText(`Cars: ${gameRef.current.enemyCars.length}`, SCREEN_WIDTH - 200, 65)
  }

  const drawPaused = (ctx) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    ctx.fillStyle = COLORS.white
    ctx.font = 'bold 64px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('PAUSED', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 60)

    ctx.font = '28px sans-serif'
    ctx.fillText('Press P to Resume or SPACE to Restart', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 40)
    ctx.textAlign = 'left'
  }

  const drawGameOver = (ctx) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    ctx.fillStyle = COLORS.enemyRed
    ctx.font = 'bold 64px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('GAME OVER', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 100)

    ctx.fillStyle = COLORS.white
    ctx.font = 'bold 40px sans-serif'
    ctx.fillText(`Score: ${score}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 20)
    ctx.fillText(`Distance: ${distance}m`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 30)

    ctx.font = '28px sans-serif'
    ctx.fillText(`Level Reached: ${level}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 80)

    ctx.fillText('Press SPACE to Restart or ESC to Menu', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 140)
    ctx.textAlign = 'left'
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    let animationFrameId

    const gameLoop = () => {
      update()
      draw(ctx)
      animationFrameId = requestAnimationFrame(gameLoop)
    }

    gameLoop()
    return () => cancelAnimationFrame(animationFrameId)
  }, [gameState])

  return (
    <div className="game-container">
      <canvas
        ref={canvasRef}
        width={SCREEN_WIDTH}
        height={SCREEN_HEIGHT}
        className="game-canvas"
      />
    </div>
  )
}