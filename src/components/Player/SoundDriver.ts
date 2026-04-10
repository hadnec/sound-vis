import Drawer from './Drawer';

class SoundDriver {
  private readonly audioFile: Blob;
  private drawer?: Drawer;
  private context: AudioContext;
  private gainNode?: GainNode = undefined;
  private audioBuffer?: AudioBuffer = undefined;
  private bufferSource?: AudioBufferSourceNode = undefined;
  private startedAt = 0;
  private pausedAt = 0;
  private isRunning = false;
  private animationFrameId?: number;
  private onTimeUpdateCallback?: (time: number) => void;
  private onEndedCallback?: () => void;

  constructor(audioFile: Blob) {
    this.audioFile = audioFile;
    this.context = new AudioContext();
  }

  public init(parent: HTMLElement | null) {
    return new Promise((resolve, reject) => {
      if (!parent) {
        reject(new Error('Parent element not found'));
        return;
      }

      const reader = new FileReader();
      reader.readAsArrayBuffer(this.audioFile);
      reader.onload = (event: ProgressEvent<FileReader>) =>
        this.loadSound(event).then(buffer => {
          this.audioBuffer = buffer;
          this.drawer = new Drawer(buffer, parent);
          
          let wasRunningBeforeSeek = false;
          
          this.drawer.onSeekStart(() => {
            wasRunningBeforeSeek = this.isRunning;
            if (this.isRunning) {
              this.pause();
            }
          });
          
          this.drawer.onSeeking((time) => {
            this.pausedAt = time;
            this.updateTime(time);
          });
          
          this.drawer.onSeekEnd((time) => {
            this.pausedAt = time;
            this.updateTime(time);
            if (wasRunningBeforeSeek) {
              this.play();
            }
          });

          this.drawer.onSeekClick((time) => {
            this.seek(time);
          });
          
          resolve(undefined);
        }).catch(reject);
      reader.onerror = reject;
    });
  }

  private loadSound(readerEvent: ProgressEvent<FileReader>) {
    if (!readerEvent?.target?.result) {
      throw new Error('Can not read file');
    }

    return this.context.decodeAudioData(
      readerEvent.target.result as ArrayBuffer
    );
  }

  public async play() {
    if (!this.audioBuffer) {
      throw new Error('Play error. Audio buffer is not exists.');
    }

    if (this.isRunning) {
      return;
    }

    if (this.context.state === 'suspended') {
      await this.context.resume();
    }

    this.gainNode = this.context.createGain();
    this.bufferSource = this.context.createBufferSource();
    this.bufferSource.buffer = this.audioBuffer;

    this.bufferSource.connect(this.gainNode);
    this.gainNode.connect(this.context.destination);

    this.bufferSource.start(0, this.pausedAt);

    this.startedAt = this.context.currentTime - this.pausedAt;
    this.pausedAt = 0;
    this.isRunning = true;

    this.bufferSource.onended = () => {
      if (this.isRunning) {
        this.stop();
        if (this.onEndedCallback) {
          this.onEndedCallback();
        }
      }
    };

    this.startAnimation();
  }

  public async pause(reset?: boolean) {
    if (!this.bufferSource || !this.gainNode) {
      return;
    }

    this.pausedAt = reset ? 0 : this.context.currentTime - this.startedAt;
    
    this.bufferSource.onended = null;
    
    try {
      this.bufferSource.stop();
    } catch (e) {
      // Ignore if already stopped
    }
    
    this.bufferSource.disconnect();
    this.gainNode.disconnect();
    this.isRunning = false;
    this.stopAnimation();

    if (reset) {
      this.updateTime(0);
    } else {
      this.updateTime(this.pausedAt);
    }
  }

  public stop() {
    this.pause(true);
  }

  public async seek(time: number) {
    const wasRunning = this.isRunning;
    if (wasRunning) {
      await this.pause();
    }
    this.pausedAt = time;
    this.updateTime(time);
    if (wasRunning) {
      await this.play();
    }
  }

  public changeVolume(volume: number) {
    if (!this.gainNode) {
      return;
    }
    this.gainNode.gain.value = volume;
  }

  public getCurrentTime() {
    if (this.isRunning) {
      return this.context.currentTime - this.startedAt;
    }
    return this.pausedAt;
  }

  public drawChart(theme: 'light' | 'dark' = 'light') {
    this.drawer?.init(theme);
    this.updateTime(this.getCurrentTime());
  }

  public onTimeUpdate(callback: (time: number) => void) {
    this.onTimeUpdateCallback = callback;
  }

  public onEnded(callback: () => void) {
    this.onEndedCallback = callback;
  }

  private updateTime(time: number) {
    if (this.drawer) {
      this.drawer.updateCursor(time);
    }
    if (this.onTimeUpdateCallback) {
      this.onTimeUpdateCallback(time);
    }
  }

  private startAnimation() {
    const animate = () => {
      if (this.isRunning) {
        const currentTime = this.context.currentTime - this.startedAt;
        this.updateTime(currentTime);
        this.animationFrameId = requestAnimationFrame(animate);
      }
    };
    this.animationFrameId = requestAnimationFrame(animate);
  }

  private stopAnimation() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
  }
  
  public getDuration() {
    return this.audioBuffer?.duration || 0;
  }
}

export default SoundDriver;
