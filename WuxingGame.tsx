import React, { useEffect, useState } from 'react'

type ElementType = 'metal' | 'water' | 'wood' | 'fire' | 'earth'
type OwnerType = 'A' | 'B'

type Piece = {
  owner: OwnerType
  element: ElementType
}

type Cell = Piece | null

type Board = Cell[][]

export default function WuxingGame() {
  const SIZE = 5

  const createInitialBoard = (): Board => [
    [
      { owner: 'B', element: 'earth' },
      { owner: 'B', element: 'fire' },
      { owner: 'B', element: 'wood' },
      { owner: 'B', element: 'water' },
      { owner: 'B', element: 'metal' }
    ],
    [null, null, null, null, null],
    [null, null, null, null, null],
    [null, null, null, null, null],
    [
      { owner: 'A', element: 'metal' },
      { owner: 'A', element: 'water' },
      { owner: 'A', element: 'wood' },
      { owner: 'A', element: 'fire' },
      { owner: 'A', element: 'earth' }
    ]
  ]

  const overcome: Record<ElementType, ElementType> = {
    metal: 'wood',
    wood: 'earth',
    earth: 'water',
    water: 'fire',
    fire: 'metal'
  }

  const generate: Record<ElementType, ElementType> = {
    metal: 'water',
    water: 'wood',
    wood: 'fire',
    fire: 'earth',
    earth: 'metal'
  }

  const names: Record<ElementType, string> = {
    metal: '金',
    water: '水',
    wood: '木',
    fire: '火',
    earth: '土'
  }

  const colors = {
    metal: 'bg-white text-black',
    water: 'bg-black text-white',
    wood: 'bg-cyan-500 text-white',
    fire: 'bg-red-500 text-white',
    earth: 'bg-yellow-400 text-black'
  }

  const [board, setBoard] = useState<Board>(createInitialBoard())
  const [gameMode, setGameMode] = useState<string | null>(null)
  const [showModeSelect, setShowModeSelect] = useState(true)
  const [showDifficultySelect, setShowDifficultySelect] = useState(false)
  const [difficulty, setDifficulty] = useState(1)
  const [turn, setTurn] = useState<OwnerType>('A')
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null)
  const [winner, setWinner] = useState<string | null>(null)
  const [message, setMessage] = useState('请选择棋子')
  // transformLock: 转化后设为3，每次switchTurn减1，为0时才允许转化
  // 这样确保：转化方走完→对手不能转化→己方不能转化→对手才能转化
  const [transformLock, setTransformLock] = useState(0)

  const [history, setHistory] = useState<
    {
      board: Board
      turn: OwnerType
      transformLock: number
    }[]
  >([])

  const [undoCountA, setUndoCountA] = useState(0)
  const [undoCountB, setUndoCountB] = useState(0)
  // AI思考中标志：防止玩家在AI的700ms延迟内误操作，也用于悔棋步数判断
  const [aiThinking, setAiThinking] = useState(false)

  function cloneBoard(boardState: Board): Board {
    return boardState.map(row =>
      row.map(cell =>
        cell ? { ...cell } : null
      )
    )
  }

  function resetGame() {
    setBoard(createInitialBoard())
    setTurn('A')
    setSelected(null)
    setWinner(null)
    setMessage('请选择棋子')
    setTransformLock(0)
    setAiThinking(false)
  }

  // lockOverride：转化操作时传入转化前的lock值（0），避免React异步拿到错误的state
  function saveHistory(lockOverride?: number) {
    const lockToSave = lockOverride !== undefined ? lockOverride : transformLock
    setHistory(prev => [
      ...prev,
      {
        board: cloneBoard(board),
        turn,
        transformLock: lockToSave
      }
    ])
  }

  function backToLobby() {
    resetGame()
    setGameMode(null)
    setShowModeSelect(true)
    setShowDifficultySelect(false)
  }

  function startMode(mode: string) {
    if (mode === 'pvc') {
      setShowModeSelect(false)
      setShowDifficultySelect(true)
      return
    }

    setGameMode(mode)
    setShowModeSelect(false)
    resetGame()
  }

  function startAIGame(level: number) {
    setDifficulty(level)
    setGameMode('pvc')
    setShowDifficultySelect(false)
    setShowModeSelect(false)
    resetGame()
  }

  function undoMove(player: OwnerType) {
    if (history.length === 0) {
      return
    }

    if (gameMode === 'online') {
      const approved = window.confirm(
        `${player} 请求悔棋，是否同意？`
      )

      if (!approved) {
        return
      }
    }

    let stepsBack = 1

    if (gameMode === 'pvc') {
      // aiThinking=true说明AI还在延迟中未落子，只需撤回玩家那一步
      // aiThinking=false说明AI已落子，需同时撤回AI和玩家共两步
      stepsBack = aiThinking ? 1 : 2
    } else {
      if (
        (player === 'A' && turn === 'B') ||
        (player === 'B' && turn === 'A')
      ) {
        stepsBack = 1
      } else {
        stepsBack = 2
      }
    }

    if (history.length < stepsBack) {
      return
    }

    const snapshot = history[history.length - stepsBack]

    setBoard(cloneBoard(snapshot.board))
    setTurn(snapshot.turn)
    // 恢复历史快照中的transformLock
    setTransformLock(snapshot.transformLock)

    setHistory(prev =>
      prev.slice(0, prev.length - stepsBack)
    )

    if (player === 'A') {
      setUndoCountA(v => v + 1)
    } else {
      setUndoCountB(v => v + 1)
    }

    setSelected(null)
    setWinner(null)
    setAiThinking(false)
    setMessage('已悔棋')
  }

  function isSanJie(row: number, col: number) {
    return row >= 1 && row <= 3 && col >= 1 && col <= 3
  }

  function switchTurn() {
    setTurn(prev => (prev === 'A' ? 'B' : 'A'))

    // 每次切换回合，锁定计数减1，到0为止
    setTransformLock(prev => Math.max(0, prev - 1))
  }

  function getValidMoves(boardState: Board, row: number, col: number) {
    const piece = boardState[row][col]

    if (!piece) return []

    const directions = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ]

    const moves: { row: number; col: number }[] = []

    for (const [dr, dc] of directions) {
      let nr = row + dr
      let nc = col + dc

      if (nc < 0) nc = SIZE - 1
      if (nc >= SIZE) nc = 0

      if (nr < 0 || nr >= SIZE) continue

      const target = boardState[nr][nc]

      if (!target) {
        moves.push({ row: nr, col: nc })
        continue
      }

      if (target.owner === piece.owner) continue

      if (overcome[piece.element] === target.element) {
        moves.push({ row: nr, col: nc })
      }
    }

    return moves
  }

  function isPieceThreatened(boardState: Board, row: number, col: number) {
    const piece = boardState[row][col]

    if (!piece) return false

    const directions = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ]

    for (const [dr, dc] of directions) {
      let nr = row + dr
      let nc = col + dc

      if (nc < 0) nc = SIZE - 1
      if (nc >= SIZE) nc = 0

      if (nr < 0 || nr >= SIZE) continue

      const enemy = boardState[nr][nc]

      if (!enemy) continue

      if (enemy.owner === piece.owner) continue

      if (overcome[enemy.element] === piece.element) {
        return true
      }
    }

    return false
  }

  function countThreats(boardState: Board, owner: OwnerType) {
    let threats = 0

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const piece = boardState[r][c]

        if (!piece || piece.owner !== owner) continue

        if (isPieceThreatened(boardState, r, c)) {
          threats++
        }
      }
    }

    return threats
  }

  function countAttackChances(boardState: Board, owner: OwnerType) {
    let attacks = 0

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const piece = boardState[r][c]

        if (!piece || piece.owner !== owner) continue

        const moves = getValidMoves(boardState, r, c)

        for (const move of moves) {
          const target = boardState[move.row][move.col]

          if (target && target.owner !== owner) {
            attacks++
          }
        }
      }
    }

    return attacks
  }

  // 评估转化的即时战术价值（转化后能否形成攻击或解除威胁）
  function evaluateTransformPotential(boardState: Board, row: number, col: number): number {
    const piece = boardState[row][col]
    if (!piece) return 0

    const newElement = generate[piece.element]
    let bonus = 0

    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]

    for (const [dr, dc] of dirs) {
      let nr = row + dr
      let nc = col + dc
      if (nc < 0) nc = SIZE - 1
      if (nc >= SIZE) nc = 0
      if (nr < 0 || nr >= SIZE) continue

      const neighbor = boardState[nr][nc]
      if (!neighbor) continue

      if (neighbor.owner !== piece.owner) {
        // 转化后能克敌：高价值奖励
        if (overcome[newElement] === neighbor.element) bonus += 600
        // 转化后反被新邻居克：惩罚
        if (overcome[neighbor.element] === newElement) bonus -= 400
      }
      // 转化前被邻居克制，转化后不再被克：解除威胁奖励
      if (overcome[neighbor.element] === piece.element &&
          overcome[neighbor.element] !== newElement) bonus += 300
    }

    // 转化后自身仍被威胁：额外惩罚
    const tempBoard = boardState.map(r => [...r])
    tempBoard[row][col] = { ...piece, element: newElement }
    if (isPieceThreatened(tempBoard, row, col)) bonus -= 300

    return bonus
  }

  function simulateMove(boardState: Board, action: any): Board {
    const newBoard = boardState.map(r => [...r])

    if (action.type === 'transform') {
      const piece = newBoard[action.from.row][action.from.col]

      if (piece) {
        newBoard[action.from.row][action.from.col] = {
          ...piece,
          element: generate[piece.element]
        }
      }

      return newBoard
    }

    const movingPiece = newBoard[action.from.row][action.from.col]

    newBoard[action.to.row][action.to.col] = movingPiece
    newBoard[action.from.row][action.from.col] = null

    return newBoard
  }

  function generateActions(boardState: Board, owner: OwnerType, currentTransformLock: number) {
    const actions: any[] = []

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const piece = boardState[r][c]

        if (!piece || piece.owner !== owner) continue

        const moves = getValidMoves(boardState, r, c)

        for (const move of moves) {
          actions.push({
            type: 'move',
            from: { row: r, col: c },
            to: move
          })
        }

        // 只有锁定为0时才允许转化
        if (currentTransformLock <= 0 && isSanJie(r, c)) {
          actions.push({
            type: 'transform',
            from: { row: r, col: c }
          })
        }
      }
    }

    return actions
  }

  function evaluateWinner(boardState: Board): number | null {
    for (let c = 0; c < SIZE; c++) {
      const topPiece = boardState[0][c]
      const bottomPiece = boardState[4][c]

      if (topPiece && topPiece.owner === 'A') {
        return -1000000
      }

      if (bottomPiece && bottomPiece.owner === 'B') {
        return 1000000
      }
    }

    let playerCount = 0
    let aiCount = 0

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const piece = boardState[r][c]

        if (!piece) continue

        if (piece.owner === 'A') playerCount++
        if (piece.owner === 'B') aiCount++
      }
    }

    if (playerCount === 0) return 1000000
    if (aiCount === 0) return -1000000

    return null
  }

  function evaluateBoard(boardState: Board): number {
    const winScore = evaluateWinner(boardState)
    if (winScore !== null) return winScore

    let score = 0

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const piece = boardState[r][c]
        if (!piece) continue

        const mobility = getValidMoves(boardState, r, c).length
        const threatened = isPieceThreatened(boardState, r, c)

        if (piece.owner === 'B') {
          // 推进奖励：越靠近A底线（row=4）越好
          score += r * 260
          score += mobility * 35
          // 接近目标行额外奖励
          if (r >= 3) score += 900
          if (r === 4) score += 2000
          // 被威胁扣分
          if (threatened) score -= 500
          // 转化潜力（仅三界内棋子）
          if (isSanJie(r, c)) score += evaluateTransformPotential(boardState, r, c) * 0.4
        }

        if (piece.owner === 'A') {
          // A越靠近row=0（A的目标）越危险，AI要大力压制
          score -= (4 - r) * 260
          score -= mobility * 30
          // A接近目标行（row=0、1）：AI高度警戒
          if (r <= 1) score -= 1500
          if (r === 0) score -= 3000
          // A被威胁对AI有利
          if (threatened) score += 250
        }
      }
    }

    // 全局进攻/防守态势
    score += countAttackChances(boardState, 'B') * 220
    score -= countAttackChances(boardState, 'A') * 200

    return score
  }

  function minimax(
    boardState: Board,
    depth: number,
    maximizing: boolean,
    currentTransformLock: number,
    alpha = -Infinity,
    beta = Infinity
  ): number {
    const winner = evaluateWinner(boardState)

    if (winner !== null) {
      return winner
    }

    if (depth <= 0) {
      return evaluateBoard(boardState)
    }

    const owner: OwnerType = maximizing ? 'B' : 'A'

    let actions = generateActions(boardState, owner, currentTransformLock)

    // 预计算启发分后排序，避免sort内重复模拟
    const scored = actions.map(a => ({
      action: a,
      heuristic: evaluateBoard(simulateMove(boardState, a))
    }))
    scored.sort((a, b) => maximizing
      ? b.heuristic - a.heuristic
      : a.heuristic - b.heuristic
    )

    // 深度越大剪枝越激进，控制搜索树规模
    const limit = depth >= 4 ? 6 : depth >= 3 ? 8 : scored.length
    const pruned = scored.slice(0, limit)

    // 下一层的transformLock
    const nextLock = Math.max(0, currentTransformLock - 1)

    if (maximizing) {
      let best = -Infinity

      for (const { action } of pruned) {
        const simulated = simulateMove(boardState, action)
        const nextTransformLock = action.type === 'transform' ? 3 : nextLock

        const score = minimax(simulated, depth - 1, false, nextTransformLock, alpha, beta)

        best = Math.max(best, score)
        alpha = Math.max(alpha, best)
        if (beta <= alpha) break
      }

      return best
    }

    let best = Infinity

    for (const { action } of pruned) {
      const simulated = simulateMove(boardState, action)
      const nextTransformLock = action.type === 'transform' ? 3 : nextLock

      const score = minimax(simulated, depth - 1, true, nextTransformLock, alpha, beta)

      best = Math.min(best, score)
      beta = Math.min(beta, best)
      if (beta <= alpha) break
    }

    return best
  }

  function checkVictory(boardState: Board) {
    for (let c = 0; c < SIZE; c++) {
      const topPiece = boardState[0][c]
      const bottomPiece = boardState[4][c]

      if (topPiece && topPiece.owner === 'A') {
        setWinner('玩家A获胜')
        return true
      }

      if (bottomPiece && bottomPiece.owner === 'B') {
        setWinner(gameMode === 'pvc' ? 'AI获胜' : '玩家B获胜')
        return true
      }
    }

    let playerCount = 0
    let aiCount = 0

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const piece = boardState[r][c]

        if (!piece) continue

        if (piece.owner === 'A') playerCount++
        if (piece.owner === 'B') aiCount++
      }
    }

    if (playerCount === 0) {
      setWinner(gameMode === 'pvc' ? 'AI获胜' : '玩家B获胜')
      return true
    }

    if (aiCount === 0) {
      setWinner('玩家A获胜')
      return true
    }

    return false
  }

  function handleCellClick(row: number, col: number) {
    if (winner) return
    // AI思考期间禁止玩家操作，防止状态混乱
    if (gameMode === 'pvc' && aiThinking) return

    const piece = board[row][col]

    if (selected) {
      const moves = getValidMoves(board, selected.row, selected.col)

      const valid = moves.some(m => m.row === row && m.col === col)

      if (valid) {
        saveHistory()

        const newBoard = board.map(r => [...r])

        newBoard[row][col] = newBoard[selected.row][selected.col]
        newBoard[selected.row][selected.col] = null

        setBoard(newBoard)
        setSelected(null)

        if (!checkVictory(newBoard)) {
          switchTurn()
        }

        return
      }
    }

    if (piece && piece.owner === turn) {
      setSelected({ row, col })
      setMessage(`${turn === 'A' ? '玩家A' : '玩家B'}选择了${names[piece.element]}`)
    }
  }

  function transformPiece() {
    if (!selected) {
      setMessage('请先选择棋子')
      return
    }

    if (gameMode === 'pvc' && aiThinking) return

    // transformLock > 0 时双方都不能转化
    if (transformLock > 0) {
      setMessage('当前无法进行五行转化（冷却中）')
      return
    }

    const { row, col } = selected

    if (!isSanJie(row, col)) {
      setMessage('只能在三界区域进行转化')
      return
    }

    const piece = board[row][col]

    if (!piece) {
      return
    }

    // 保存转化前的lock值（此时为0），确保悔棋后能正确恢复冷却状态
    saveHistory(transformLock)

    const newBoard = board.map(r => [...r])

    newBoard[row][col] = {
      ...piece,
      element: generate[piece.element]
    }

    setBoard(newBoard)
    setSelected(null)
    // 转化后锁定3回合：对手不能转化 → 己方不能转化 → 对手才能转化
    setTransformLock(3)
    setMessage(`${names[piece.element]}转化为${names[generate[piece.element]]}`)

    switchTurn()
  }

  function aiMove() {
    if (gameMode !== 'pvc') return
    if (turn !== 'B') return
    if (winner) return

    // 难度直接映射搜索深度：1=depth1 ... 5=depth5
    // 统一用minimax评分，不再叠加evaluateMove
    const searchDepth = difficulty
    const nextLock = Math.max(0, transformLock - 1)

    const actions: any[] = []

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const piece = board[r][c]

        if (!piece || piece.owner !== 'B') continue

        const moves = getValidMoves(board, r, c)

        for (const move of moves) {
          const action = {
            type: 'move',
            from: { row: r, col: c },
            to: move
          }
          const simulatedBoard = simulateMove(board, action)
          const score = minimax(simulatedBoard, searchDepth - 1, false, nextLock)
          actions.push({ ...action, score })
        }

        // transformLock为0时AI才能转化
        if (transformLock <= 0 && isSanJie(r, c)) {
          const action = {
            type: 'transform',
            from: { row: r, col: c }
          }
          const simulatedBoard = simulateMove(board, action)
          const score = minimax(simulatedBoard, searchDepth - 1, false, 3)
          actions.push({ ...action, score })
        }
      }
    }

    if (actions.length === 0) {
      setWinner('玩家获胜：AI无法行动')
      return
    }

    actions.sort((a, b) => b.score - a.score)

    const bestAction = actions[0]

    // 标记AI思考中，阻止玩家在延迟期间操作
    setAiThinking(true)

    setTimeout(() => {
      if (turn !== 'B') {
        setAiThinking(false)
        return
      }
      saveHistory()

      const newBoard = board.map(r => [...r])

      if (bestAction.type === 'transform') {
        const piece = newBoard[bestAction.from.row][bestAction.from.col]

        if (!piece) {
          setAiThinking(false)
          return
        }

        newBoard[bestAction.from.row][bestAction.from.col] = {
          ...piece,
          element: generate[piece.element]
        }

        setBoard(newBoard)
        setTransformLock(3)
        setTurn('A')
        setAiThinking(false)
        setMessage('AI进行了五行转化')

        return
      }

      const movingPiece = newBoard[bestAction.from.row][bestAction.from.col]

      newBoard[bestAction.to.row][bestAction.to.col] = movingPiece
      newBoard[bestAction.from.row][bestAction.from.col] = null

      setBoard(newBoard)
      setAiThinking(false)

      if (!checkVictory(newBoard)) {
        setTurn('A')
        setMessage('AI已行动')
      }
    }, 700)
  }

  useEffect(() => {
    aiMove()
  }, [turn])

  if (showDifficultySelect) {
    return (
      <div className="min-h-screen bg-[#071826] text-white flex items-center justify-center p-6">
        <div className="bg-[#0d2233] border border-cyan-900 rounded-3xl p-10 shadow-2xl max-w-xl w-full text-center space-y-6">
          <h1 className="text-5xl font-bold">选择AI难度</h1>

          <div className="flex flex-col gap-4 pt-4">
            <button onClick={() => startAIGame(1)} className="py-4 rounded-md bg-green-700 hover:bg-green-600 text-xl font-bold">入门</button>
            <button onClick={() => startAIGame(2)} className="py-4 rounded-md bg-cyan-700 hover:bg-cyan-600 text-xl font-bold">简单</button>
            <button onClick={() => startAIGame(3)} className="py-4 rounded-md bg-yellow-700 hover:bg-yellow-600 text-xl font-bold">普通</button>
            <button onClick={() => startAIGame(4)} className="py-4 rounded-md bg-orange-700 hover:bg-orange-600 text-xl font-bold">困难</button>
            <button onClick={() => startAIGame(5)} className="py-4 rounded-md bg-red-700 hover:bg-red-600 text-xl font-bold">极限</button>
          </div>

          <button
            onClick={() => {
              setShowDifficultySelect(false)
              setShowModeSelect(true)
            }}
            className="mt-6 px-6 py-3 rounded-md bg-slate-700 hover:bg-slate-600 text-lg font-bold"
          >
            返回
          </button>
        </div>
      </div>
    )
  }

  if (showModeSelect) {
    return (
      <div className="min-h-screen bg-[#071826] text-white flex items-center justify-center p-6">
        <div className="bg-[#0d2233] border border-cyan-900 rounded-3xl p-10 shadow-2xl max-w-xl w-full text-center space-y-6">
          <h1 className="text-5xl font-bold">五行棋</h1>

          <div className="flex flex-col gap-4 pt-4">
            <button
              onClick={() => {
                setShowDifficultySelect(true)
                setShowModeSelect(false)
              }}
              className="py-4 rounded-md bg-red-700 hover:bg-red-600 text-xl font-bold transition"
            >
              Player vs Computer
            </button>

            <button
              onClick={() => startMode('pvp')}
              className="py-4 rounded-md bg-blue-700 hover:bg-blue-600 text-xl font-bold transition"
            >
              Player vs Player
            </button>

            <button
              onClick={() => startMode('online')}
              className="py-4 rounded-md bg-purple-700 hover:bg-purple-600 text-xl font-bold transition"
            >
              Player vs Player (Online)
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#071826] text-white flex flex-col items-center justify-center p-6 gap-6">
      <div className="text-center space-y-2">
        <h1 className="text-5xl font-bold">五行棋</h1>
        <p className="text-lg">
          当前回合：{turn === 'A' ? '玩家' : gameMode === 'pvc' ? 'AI' : '玩家B'}
        </p>
        <p className="text-sm text-cyan-200">{message}</p>
        {transformLock > 0 && (
          <p className="text-xs text-yellow-400">五行转化冷却中（剩余 {transformLock} 回合）</p>
        )}
      </div>

      <div className="grid grid-cols-5 gap-2 bg-[#10263a] p-5 rounded-[28px] shadow-2xl border border-cyan-950">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const isCenter = isSanJie(r, c)
            const isSelected = selected?.row === r && selected?.col === c

            return (
              <div
                key={`${r}-${c}`}
                onClick={() => handleCellClick(r, c)}
                className={`
                  w-20 h-20 rounded-2xl
                  flex items-center justify-center
                  text-3xl font-bold
                  cursor-pointer
                  transition-all duration-200
                  ${isCenter
                    ? 'border border-dashed border-cyan-400 bg-[#16324a]'
                    : 'border border-slate-700 bg-[#16324a]'}
                  ${isSelected ? 'scale-105 ring-2 ring-white' : ''}
                `}
              >
                {cell && (
                  <div
                    className={`
                      w-full h-full rounded-2xl
                      flex items-center justify-center
                      ${colors[cell.element]}
                      ${cell.owner === 'B' ? 'rotate-180' : ''}
                    `}
                  >
                    {names[cell.element]}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      <div className="flex gap-4 flex-wrap justify-center">
        <button
          onClick={transformPiece}
          disabled={transformLock > 0}
          className={`px-6 py-3 rounded-md transition text-lg font-bold ${
            transformLock > 0
              ? 'bg-slate-600 text-slate-400 cursor-not-allowed'
              : 'bg-cyan-700 hover:bg-cyan-600'
          }`}
        >
          五行转化{transformLock > 0 ? `（${transformLock}）` : ''}
        </button>

        <button
          onClick={resetGame}
          className="px-6 py-3 rounded-md bg-slate-700 hover:bg-slate-600 transition text-lg font-bold"
        >
          重新开始
        </button>

        {gameMode === 'pvc' ? (
          <button
            onClick={() => undoMove('A')}
            className="px-6 py-3 rounded-md bg-yellow-700 hover:bg-yellow-600 transition text-lg font-bold"
          >
            悔棋 ({undoCountA})
          </button>
        ) : (
          <>
            <button
              onClick={() => undoMove('A')}
              className="px-6 py-3 rounded-md bg-yellow-700 hover:bg-yellow-600 transition text-lg font-bold"
            >
              玩家A悔棋 ({undoCountA})
            </button>

            <button
              onClick={() => undoMove('B')}
              className="px-6 py-3 rounded-md bg-orange-700 hover:bg-orange-600 transition text-lg font-bold"
            >
              玩家B悔棋 ({undoCountB})
            </button>
          </>
        )}

        <button
          onClick={backToLobby}
          className="px-6 py-3 rounded-md bg-red-800 hover:bg-red-700 transition text-lg font-bold"
        >
          返回大厅
        </button>
      </div>

      {winner && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-[#10263a] border border-cyan-700 text-white p-10 rounded-2xl text-center shadow-2xl space-y-5">
            <h2 className="text-4xl font-bold">游戏结束</h2>
            <p className="text-2xl">{winner}</p>

            <button
              onClick={resetGame}
              className="px-6 py-3 rounded-md bg-cyan-700 text-white text-lg"
            >
              再来一局
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
