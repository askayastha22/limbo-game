import { useEffect, useRef, useState } from 'react';
import { levels } from '../../levels';
import { Clearing } from './Clearing';
import { Wordmark } from './Wordmark';
import './GameUI.css';

interface MenuProps {
  mode: 'start' | 'pause' | 'death' | 'complete';
  chapter: number;
  deaths: number;
  muted: boolean;
  onMute: () => void;
  onPlay: (chapter: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

function Utilities({ muted, onMute }: Pick<MenuProps, 'muted' | 'onMute'>) {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  const sound = muted ? 'Enable sound' : 'Mute sound';
  const screen = full ? 'Exit fullscreen' : 'Enter fullscreen';
  return (
    <div className="utilities">
      <button aria-label={sound} title={sound} onClick={onMute}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" />
          <path d={muted ? 'M16 10l5 5m0-5-5 5' : 'M15.5 8.5q3.5 3.5 0 7M18.5 5.5q6.5 6.5 0 13'} />
        </svg>
      </button>
      {document.fullscreenEnabled && (
        <button aria-label={screen} title={screen}
          onClick={() => full ? document.exitFullscreen() : document.documentElement.requestFullscreen()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={full ? 'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5' : 'M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4'} />
          </svg>
        </button>
      )}
    </div>
  );
}

const keymap = [
  ['Move', 'A / D', '← / →'], ['Jump', 'W / ↑', 'Space'],
  ['Grab / interact', 'E', 'Shift'], ['Pause', 'Esc'], ['Retry after death', 'R'],
];

const touchMap = [
  ['Move', '← / →'], ['Jump', '↑'], ['Grab / interact', 'Grab'],
  ['Pause', 'Ⅱ'], ['Retry after death', 'Retry'],
];

function Controls() {
  const bindings = window.matchMedia('(pointer: coarse)').matches ? touchMap : keymap;
  return (
    <div className="controls">
      {bindings.map(([name, ...keys]) => (
        <div key={name}><span>{name}</span>{keys.map(key => <kbd key={key}>{key}</kbd>)}</div>
      ))}
    </div>
  );
}

export function GameUI(props: MenuProps) {
  const { mode, chapter, deaths, onPlay, onResume, onRestart, onHome } = props;
  const [panel, setPanel] = useState<'main' | 'chapters' | 'controls'>('main');
  const [active, setActive] = useState(0);
  const nav = useRef<HTMLElement>(null);
  const main = panel === 'main';
  const title = mode === 'start' && main;
  const inWoods = mode === 'start' || mode === 'complete';
  const open = (name: typeof panel) => {
    setActive(0);
    setPanel(name);
  };
  const controls = { label: 'Controls', action: () => open('controls') };
  const home = { label: 'Main menu', action: onHome };
  const retry = { label: 'Retry', action: onRestart };
  const entries = {
    start: [
      { label: 'Begin', action: () => onPlay(0) },
      { label: 'Chapters', action: () => open('chapters') }, controls,
    ],
    pause: [{ label: 'Resume', action: onResume }, { label: 'Restart checkpoint', action: onRestart }, controls, home],
    death: [retry, home],
    complete: [home, { label: 'Play again', action: () => onPlay(0) }],
  };
  const items = main ? entries[mode] : [
    ...(panel === 'chapters' ? levels.map((level, i) => ({
      label: level.name, action: () => onPlay(i),
    })) : []),
    { label: 'Back', action: () => open('main') },
  ];
  const heading = main ? { start: 'Shadow', pause: 'Paused', death: 'Lost', complete: 'The End' }[mode] : panel;

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        e.preventDefault();
        const next = (active + (e.code === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        nav.current?.querySelectorAll('button')[next]?.focus();
      } else if ((e.code === 'Enter' || e.code === 'Space') && (!(e.target instanceof HTMLButtonElement) || nav.current?.contains(e.target))) {
        e.preventDefault();
        if (!e.repeat) items[active].action();
      } else if (!e.repeat && e.code === 'Escape') {
        if (!main) open('main');
        else if (mode === 'pause') onResume();
      } else if (!e.repeat && mode === 'death' && e.code === 'KeyR') onRestart();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  return (
    <main className={`menu ${mode} ${main ? '' : 'submenu'}`}>
      {inWoods && <Clearing />}
      <section className="choices" key={panel}>
        {title ? <Wordmark /> : <h2>{heading}</h2>}
        {!inWoods && main && <p className="stats">{levels[chapter].name} &nbsp; / &nbsp; {deaths} {deaths === 1 ? 'death' : 'deaths'}</p>}
        {panel === 'controls' && <Controls />}
        <nav ref={nav} aria-label={heading}>
          {items.map((item, i) => (
            <button key={item.label} className={active === i ? 'current' : ''}
              onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={item.action}>
              {panel === 'chapters' && i < levels.length && <small>0{i + 1}</small>}
              {item.label}
            </button>
          ))}
        </nav>
      </section>
      <footer>
        <div className="hints">
          <span><kbd>↑</kbd><kbd>↓</kbd>Navigate</span>
          <span><kbd>Enter</kbd>Select</span>
        </div>
        <Utilities muted={props.muted} onMute={props.onMute} />
      </footer>
    </main>
  );
}
