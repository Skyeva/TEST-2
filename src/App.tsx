/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Flag, 
  Bomb, 
  RotateCcw, 
  Clock, 
  Trophy, 
  Frown, 
  Settings2,
  Info
} from 'lucide-react';

// --- Types ---

type Difficulty = 'easy' | 'medium' | 'hard';

interface GameConfig {
  rows: number;
  cols: number;
  mines: number;
}

const CONFIGS: Record<Difficulty, GameConfig> = {
  easy: { rows: 9, cols: 9, mines: 10 },
  medium: { rows: 16, cols: 16, mines: 40 },
  hard: { rows: 16, cols: 30, mines: 99 },
};

interface Cell {
  r: number;
  c: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  neighborMines: number;
}

type GameStatus = 'idle' | 'playing' | 'won' | 'lost';

// --- Utilities ---

const getNeighbors = (r: number, c: number, rows: number, cols: number) => {
  const neighbors = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        neighbors.push({ r: nr, c: nc });
      }
    }
  }
  return neighbors;
};

// --- Components ---

export default function Minesweeper() {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [grid, setGrid] = useState<Cell[][]>([]);
  const [status, setStatus] = useState<GameStatus>('idle');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  const config = CONFIGS[difficulty];

  // --- Logic ---

  const initGrid = useCallback((firstClick?: { r: number; c: number }) => {
    const { rows, cols, mines } = config;
    let newGrid: Cell[][] = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => ({
        r,
        c,
        isMine: false,
        isRevealed: false,
        isFlagged: false,
        neighborMines: 0,
      }))
    );

    // Place mines
    let minesPlaced = 0;
    while (minesPlaced < mines) {
      const r = Math.floor(Math.random() * rows);
      const c = Math.floor(Math.random() * cols);
      
      // Don't place mine on first click or its immediate neighbors
      const isProtected = firstClick && 
        Math.abs(r - firstClick.r) <= 1 && 
        Math.abs(c - firstClick.c) <= 1;

      if (!newGrid[r][c].isMine && !isProtected) {
        newGrid[r][c].isMine = true;
        minesPlaced++;
      }
    }

    // Calculate neighbors
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!newGrid[r][c].isMine) {
          const neighbors = getNeighbors(r, c, rows, cols);
          newGrid[r][c].neighborMines = neighbors.filter(n => newGrid[n.r][n.c].isMine).length;
        }
      }
    }

    return newGrid;
  }, [config]);

  const resetGame = useCallback(() => {
    const emptyGrid: Cell[][] = Array.from({ length: config.rows }, (_, r) =>
      Array.from({ length: config.cols }, (_, c) => ({
        r,
        c,
        isMine: false,
        isRevealed: false,
        isFlagged: false,
        neighborMines: 0,
      }))
    );
    setGrid(emptyGrid);
    setStatus('idle');
    setStartTime(null);
    setTime(0);
  }, [config]);

  useEffect(() => {
    resetGame();
  }, [difficulty, resetGame]);

  useEffect(() => {
    let interval: number;
    if (status === 'playing' && startTime) {
      interval = window.setInterval(() => {
        setTime(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [status, startTime]);

  const revealCell = (r: number, c: number, currentGrid: Cell[][]) => {
    if (currentGrid[r][c].isRevealed || currentGrid[r][c].isFlagged) return;

    currentGrid[r][c].isRevealed = true;

    if (currentGrid[r][c].neighborMines === 0) {
      const neighbors = getNeighbors(r, c, config.rows, config.cols);
      neighbors.forEach(n => revealCell(n.r, n.c, currentGrid));
    }
  };

  const handleCellClick = (r: number, c: number) => {
    if (status === 'won' || status === 'lost' || grid[r][c].isFlagged) return;

    let nextGrid = [...grid.map(row => row.map(cell => ({ ...cell })))];
    let nextStatus = status;

    if (status === 'idle') {
      nextGrid = initGrid({ r, c });
      setStartTime(Date.now());
      nextStatus = 'playing';
      setStatus('playing');
    }

    if (nextGrid[r][c].isMine) {
      // Game Over
      nextGrid.forEach(row => row.forEach(cell => {
        if (cell.isMine) cell.isRevealed = true;
      }));
      setStatus('lost');
      return;
    }

    revealCell(r, c, nextGrid);
    setGrid(nextGrid);

    // Check Win
    const allNonMinesRevealed = nextGrid.every(row => 
      row.every(cell => cell.isMine || cell.isRevealed)
    );

    if (allNonMinesRevealed) {
      setStatus('won');
    }
  };

  const toggleFlag = (e: React.MouseEvent | React.TouchEvent, r: number, c: number) => {
    e.preventDefault();
    if (status !== 'playing' && status !== 'idle') return;
    if (grid[r][c].isRevealed) return;

    const nextGrid = [...grid.map(row => row.map(cell => ({ ...cell })))];
    nextGrid[r][c].isFlagged = !nextGrid[r][c].isFlagged;
    setGrid(nextGrid);
    
    if (status === 'idle') {
      setStartTime(Date.now());
      setStatus('playing');
    }
  };

  const flagsUsed = useMemo(() => {
    return grid.flat().filter(c => c.isFlagged).length;
  }, [grid]);

  const minesLeft = Math.max(0, config.mines - flagsUsed);

  return (
    <div id="game-container" className="min-h-screen bg-slate-100 text-slate-800 flex items-center justify-center p-4 md:p-8 font-sans">
      
      {/* Main Card Container */}
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-4xl border border-slate-200 flex flex-col overflow-hidden">
        
        {/* Header Section */}
        <header className="flex justify-between items-center px-8 md:px-12 py-8 border-b border-slate-100">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-400 mb-1">Mines Remaining</span>
            <span className="text-4xl font-light text-slate-800 tracking-tighter tabular-nums">
              {minesLeft.toString().padStart(3, '0')}
            </span>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setShowConfig(!showConfig)}
              className="p-3 hover:bg-slate-50 rounded-full transition-colors text-slate-400 hover:text-slate-600"
            >
              <Settings2 className="w-5 h-5" />
            </button>
            
            <button 
              onClick={resetGame}
              className="w-14 h-14 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center hover:bg-slate-100 hover:border-slate-300 transition-all active:scale-95 group"
            >
              <AnimatePresence mode="wait">
                {status === 'won' ? (
                  <motion.div key="won" initial={{ scale: 0 }} animate={{ scale: 1 }}><Trophy className="w-6 h-6 text-yellow-600" /></motion.div>
                ) : status === 'lost' ? (
                  <motion.div key="lost" initial={{ scale: 0 }} animate={{ scale: 1 }}><Frown className="w-6 h-6 text-slate-400" /></motion.div>
                ) : (
                  <motion.div key="playing" initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex flex-col items-center">
                    <div className="w-6 h-6 border-2 border-slate-800 rounded-full relative">
                      <div className="absolute top-1 left-1 w-1 h-1 bg-slate-800 rounded-full"></div>
                      <div className="absolute top-1 right-1 w-1 h-1 bg-slate-800 rounded-full"></div>
                      <div className={`absolute bottom-1.5 left-1.5 right-1.5 h-[1px] bg-slate-800 rounded-full transition-all ${status === 'playing' ? 'scale-x-100' : 'scale-x-50'}`}></div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </button>

            <div className="h-8 w-[1px] bg-slate-100 mx-2" />
          </div>

          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-400 mb-1">Elapsed Time</span>
            <span className="text-4xl font-light text-slate-800 tracking-tighter tabular-nums">
              {Math.floor(time / 60).toString().padStart(2, '0')}:{(time % 60).toString().padStart(2, '0')}
            </span>
          </div>
        </header>

        {/* Difficulty Selection (Integrated) */}
        <AnimatePresence>
          {showConfig && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-slate-50 border-b border-slate-100 overflow-hidden"
            >
              <div className="px-12 py-6 flex gap-4">
                {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => {
                      setDifficulty(d);
                      setShowConfig(false);
                    }}
                    className={`flex-1 py-4 rounded-xl border-2 transition-all text-xs font-bold uppercase tracking-widest ${
                      difficulty === d 
                      ? 'bg-slate-800 border-slate-800 text-white shadow-lg' 
                      : 'bg-white border-slate-200 text-slate-400 hover:border-slate-400 hover:text-slate-600'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Game Board Section */}
        <main className="bg-slate-50 p-10 flex flex-col items-center justify-center flex-1 min-h-0 overflow-auto relative">
          {/* Explosion Flash Overlay */}
          <AnimatePresence>
            {status === 'lost' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.4, 0] }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="absolute inset-0 bg-red-500 z-10 pointer-events-none"
              />
            )}
          </AnimatePresence>

          <motion.div 
            layout
            animate={status === 'lost' ? {
              x: [0, -10, 10, -10, 10, -5, 5, 0],
              y: [0, 5, -5, 5, -5, 2, -2, 0],
            } : {}}
            transition={{ duration: 0.4 }}
            className="p-1 z-0"
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
              gap: '6px',
              width: 'fit-content'
            }}
          >
            {grid.map((row, r) => row.map((cell, c) => (
              <CellComponent 
                key={`${r}-${c}`}
                cell={cell}
                onContextMenu={(e) => toggleFlag(e, r, c)}
                status={status}
                onClickAction={() => {
                  if (flagMode) {
                    const e = { preventDefault: () => {} } as any;
                    toggleFlag(e, r, c);
                  } else {
                    handleCellClick(r, c);
                  }
                }}
              />
            )))}
          </motion.div>
        </main>

        {/* Footer Controls */}
        <footer className="px-10 py-8 flex justify-between items-center bg-white border-t border-slate-100">
          <div className="flex gap-4">
            <button 
              onClick={resetGame}
              className="px-6 py-2.5 bg-slate-800 text-white text-[10px] font-bold uppercase tracking-wider rounded-lg hover:bg-slate-700 transition-all active:scale-95 shadow-sm"
            >
              New Game
            </button>
            <div className="flex bg-slate-100 rounded-lg p-1">
              <button 
                onClick={() => setFlagMode(false)}
                className={`px-4 py-1.5 rounded-md transition-all text-[10px] font-bold uppercase tracking-wider ${!flagMode ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400'}`}
              >
                Reveal
              </button>
              <button 
                onClick={() => setFlagMode(true)}
                className={`px-4 py-1.5 rounded-md transition-all text-[10px] font-bold uppercase tracking-wider ${flagMode ? 'bg-white text-red-600 shadow-sm' : 'text-slate-400'}`}
              >
                Flag
              </button>
            </div>
          </div>
          
          <div className="flex gap-10">
            <div className="flex flex-col items-center">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Difficulty</span>
              <span className="text-xs font-bold text-slate-700 capitalize tracking-tight">{difficulty}</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Mode</span>
              <span className="text-xs font-bold text-slate-700 tracking-tight">{flagMode ? 'Flagging' : 'Clearing'}</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Modern Dialogs */}
      <AnimatePresence>
        {(status === 'won' || status === 'lost') && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white border border-slate-200 p-10 rounded-[2rem] max-w-sm w-full text-center shadow-3xl"
            >
              <h2 className={`text-4xl font-light tracking-tighter mb-2 ${status === 'won' ? 'text-slate-800' : 'text-red-600'}`}>
                {status === 'won' ? 'Victory' : 'Game Over'}
              </h2>
              <p className="text-slate-400 text-sm mb-8 leading-relaxed">
                {status === 'won' 
                  ? `Spectacular! All mines cleared in ${time} seconds.` 
                  : 'Mission failure. An explosive hazard was triggered.'}
              </p>
              
              <button 
                onClick={resetGame}
                className="w-full py-4 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold uppercase tracking-[0.2em] rounded-xl transition-all active:scale-95 shadow-xl shadow-slate-200"
              >
                Try Again
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>

  );
}

// --- Sub-Components ---

interface CellProps {
  cell: Cell;
  onClickAction: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  status: GameStatus;
}

const CellComponent: React.FC<CellProps> = ({ cell, onClickAction, onContextMenu, status }) => {
  const getNumberColor = (num: number) => {
    switch (num) {
      case 1: return 'text-blue-600';
      case 2: return 'text-green-600';
      case 3: return 'text-red-500';
      case 4: return 'text-indigo-800';
      case 5: return 'text-rose-800';
      case 6: return 'text-teal-600';
      case 7: return 'text-slate-800';
      case 8: return 'text-slate-500';
      default: return 'text-slate-600';
    }
  };

  return (
    <button
      onClick={onClickAction}
      onContextMenu={onContextMenu}
      disabled={status === 'won' || status === 'lost'}
      className={`
        w-8 h-8 md:w-10 md:h-10 flex items-center justify-center text-sm md:text-base font-bold rounded-lg
        transition-all duration-200 relative overflow-hidden group
        ${cell.isRevealed 
          ? cell.isMine && status === 'lost'
            ? 'bg-red-50 border border-red-200 shadow-none'
            : 'bg-white border border-slate-100 shadow-inner cursor-default' 
          : 'bg-slate-200 hover:bg-slate-300 border-b-2 border-slate-300 shadow-sm cursor-pointer active:scale-95 active:shadow-none active:border-b-0'
        }
      `}
    >
      <AnimatePresence mode="popLayout">
        {cell.isRevealed ? (
          <motion.div
            key="revealed"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex items-center justify-center w-full h-full"
          >
            {cell.isMine ? (
              <div className={`w-3 h-3 bg-red-600 rounded-full ${status === 'lost' ? 'shadow-[0_0_8px_rgba(220,38,38,0.5)]' : 'opacity-20'}`} />
            ) : (
              cell.neighborMines > 0 && (
                <span className={`${getNumberColor(cell.neighborMines)} font-sans drop-shadow-sm`}>
                  {cell.neighborMines}
                </span>
              )
            )}
          </motion.div>
        ) : (
          cell.isFlagged && (
            <motion.div
              key="flagged"
              initial={{ y: -5, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 5, opacity: 0 }}
              className="flex items-center justify-center"
            >
              <div className="w-1 h-5 bg-slate-800 relative translate-x-1">
                <div className="absolute top-0 right-1 w-3 h-2 bg-red-600 rounded-sm"></div>
              </div>
            </motion.div>
          )
        )}
      </AnimatePresence>
    </button>
  );
};
