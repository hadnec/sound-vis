import React, { useCallback, useState, useRef, DragEvent, useEffect } from 'react';
import { Play, Pause, Square, UploadCloud, Volume2, Moon, Sun, Trash2 } from 'lucide-react';
import SoundDriver from './SoundDriver';

function Player() {
  const soundController = useRef<undefined | SoundDriver>(undefined);
  const waveContainerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    document.body.style.backgroundColor = theme === 'dark' ? '#111827' : '#f9fafb';
  }, [theme]);

  useEffect(() => {
    if (!waveContainerRef.current) return;

    let timeoutId: NodeJS.Timeout;
    const observer = new ResizeObserver(() => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (soundController.current) {
          soundController.current.drawChart(theme);
        }
      }, 150);
    });

    observer.observe(waveContainerRef.current);

    return () => {
      observer.disconnect();
      clearTimeout(timeoutId);
    };
  }, [theme]);

  useEffect(() => {
    if (soundController.current) {
      soundController.current.drawChart(theme);
    }
  }, [theme]);

  const handleAudioFile = async (audioFile: File) => {
    if (!audioFile || !audioFile.type.includes('audio')) {
      alert('Please upload a valid audio file.');
      return;
    }

    setLoading(true);

    if (soundController.current) {
      soundController.current.stop();
    }

    const soundInstance = new SoundDriver(audioFile);
    try {
      await soundInstance.init(document.getElementById('waveContainer'));
      soundInstance.onEnded(() => {
        setIsPlaying(false);
      });
      soundController.current = soundInstance;
      setVolume(1);
      setAudioLoaded(true);
    } catch(err: any) {
      console.error(err);
      alert('Error loading audio file');
    } finally {
      setLoading(false);
      soundInstance.drawChart(theme);
    }
  };

  const clearAudio = useCallback(() => {
    if (soundController.current) {
      soundController.current.stop();
    }
    soundController.current = undefined;
    setAudioLoaded(false);
    setIsPlaying(false);
    setVolume(1);
    if (waveContainerRef.current) {
      waveContainerRef.current.innerHTML = '';
    }
  }, []);

  const uploadAudio = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const { files } = event.target;
    if (files && files.length) {
      handleAudioFile(files[0]);
    }
  }, [theme]);

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleAudioFile(e.dataTransfer.files[0]);
    }
  };

  const togglePlayer = useCallback(
    (type: string) => () => {
      if (type === 'play') {
        soundController.current?.play();
        setIsPlaying(true);
      } else if (type === 'stop') {
        soundController.current?.stop();
        setIsPlaying(false);
      } else {
        soundController.current?.pause();
        setIsPlaying(false);
      }
    },
    []
  );

  const onVolumeChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newVolume = Number(event.target.value);
      setVolume(newVolume);
      soundController.current?.changeVolume(newVolume);
    },
    []
  );

  const isDark = theme === 'dark';

  return (
    <div className={`w-full max-w-5xl mx-auto p-6 rounded-2xl shadow-sm border transition-colors duration-200 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}`}>
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h2 className={`text-2xl font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-800'}`}>Audio Player</h2>
          <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Upload an audio file to visualize and play.</p>
        </div>
        <button
          onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}
          className={`p-2 rounded-full transition-colors ${isDark ? 'bg-gray-700 text-yellow-400 hover:bg-gray-600' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          title="Toggle theme"
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>

      {!audioLoaded && !loading && (
        <div 
          className={`w-full h-64 border-2 border-dashed rounded-xl flex flex-col items-center justify-center transition-colors ${isDragging ? (isDark ? 'border-blue-500 bg-blue-900/20' : 'border-blue-500 bg-blue-50') : (isDark ? 'border-gray-600 bg-gray-700/50 hover:bg-gray-700' : 'border-gray-300 bg-gray-50 hover:bg-gray-100')}`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <UploadCloud className={`w-12 h-12 mb-4 ${isDragging ? 'text-blue-500' : (isDark ? 'text-gray-400' : 'text-gray-400')}`} />
          <p className={`font-medium mb-2 ${isDark ? 'text-gray-200' : 'text-gray-600'}`}>Drag and drop your audio file here</p>
          <p className={`text-sm mb-4 ${isDark ? 'text-gray-400' : 'text-gray-400'}`}>or</p>
          <label className="px-4 py-2 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700 transition-colors font-medium">
            Browse Files
            <input
              type="file"
              className="hidden"
              onChange={uploadAudio}
              accept="audio/*"
            />
          </label>
        </div>
      )}

      {loading && (
        <div className={`w-full h-64 flex flex-col items-center justify-center rounded-xl border ${isDark ? 'bg-gray-700/50 border-gray-600' : 'bg-gray-50 border-gray-100'}`}>
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className={`font-medium ${isDark ? 'text-gray-200' : 'text-gray-600'}`}>Processing audio...</p>
        </div>
      )}

      <div 
        ref={waveContainerRef}
        className={`w-full h-80 rounded-xl border overflow-hidden transition-colors ${(!audioLoaded || loading) ? 'hidden' : 'block'} ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`} 
        id="waveContainer" 
      />

      {!loading && audioLoaded && (
        <div className={`mt-6 flex items-center justify-between p-4 rounded-xl border transition-colors ${isDark ? 'bg-gray-700/50 border-gray-600' : 'bg-gray-50 border-gray-200'}`}>
          <div className="flex items-center gap-3">
            <button 
              type="button" 
              onClick={togglePlayer(isPlaying ? 'pause' : 'play')}
              className="w-12 h-12 flex items-center justify-center bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors shadow-sm"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-1" />}
            </button>

            <button 
              type="button" 
              onClick={togglePlayer('stop')}
              className={`w-10 h-10 flex items-center justify-center border rounded-full transition-colors ${isDark ? 'bg-gray-800 text-gray-300 border-gray-600 hover:bg-gray-700' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 w-32 sm:w-48">
              <Volume2 className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
              <input
                type="range"
                onChange={onVolumeChange}
                value={volume}
                min={0}
                max={1}
                step={0.01}
                className={`w-full h-2 rounded-lg appearance-none cursor-pointer accent-blue-600 ${isDark ? 'bg-gray-600' : 'bg-gray-200'}`}
              />
            </div>
            <div className={`flex items-center border-l pl-4 ${isDark ? 'border-gray-600' : 'border-gray-300'}`}>
              <button
                type="button"
                onClick={clearAudio}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? 'text-red-400 hover:bg-red-900/30' : 'text-red-600 hover:bg-red-50'}`}
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Player;
