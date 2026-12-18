import {
  WorkletProcessorCore,
  type WorkletInboundMessage,
  type WorkletOutboundMessage,
} from '../../src/engine/WorkletProcessorCore';
import type { PerformanceProfileId } from '../../src/engine/PerformanceProfile';
import type { MachineId } from '../../src/machines/Machine';

export interface NativeDspSessionOptions {
  sampleRateHz: number;
  projectSampleRateHz?: number;
  machineId?: MachineId;
  initialLengthMeters?: number;
  performanceProfile?: PerformanceProfileId;
  performanceInstrumentationEnabled?: boolean;
  onOutbound?: (msg: WorkletOutboundMessage) => void;
}

export interface NativeDspTimingStats {
  dspAvgUs: number;
  dspMaxUs: number;
  blocksProcessed: number;
}

const MAX_NATIVE_CHANNELS = 16;

function readNowUs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now() * 1000;
  }
  return Date.now() * 1000;
}

/**
 * Executes C.A.S.E.'s EXACT existing DSP (WorkletProcessorCore -> Tascam244DspKernel ->
 * PRE, EQ, Inserts, Faders, Universal Routing, Tape, Multitrack Record/Play, Automation,
 * MIDI, and Mixdown) directly inside the Desktop native DSP host without rewriting
 * or duplicating any audio models.
 */
export class CaseNativeDspSession {
  private core: WorkletProcessorCore;
  private sampleRateHz: number;
  private projectSampleRateHz: number;
  private outboundListener: ((msg: WorkletOutboundMessage) => void) | null;
  private scratchCap = 0;
  private planarIn: Float32Array[] = [];
  private planarOutL = new Float32Array(0);
  private planarOutR = new Float32Array(0);
  private interleavedOut = new Float32Array(0);
  private totalBlocksProcessed = 0;
  private totalProcessUs = 0;
  private maxProcessUs = 0;

  constructor(options: NativeDspSessionOptions) {
    this.sampleRateHz = options.sampleRateHz;
    this.projectSampleRateHz = options.projectSampleRateHz ?? options.sampleRateHz;
    this.outboundListener = options.onOutbound ?? null;
    this.core = new WorkletProcessorCore(
      options.sampleRateHz,
      (msg) => {
        this.outboundListener?.(msg);
      },
      options.initialLengthMeters,
      options.machineId,
      {
        projectSampleRate: this.projectSampleRateHz,
        performanceProfile: options.performanceProfile ?? 'low-latency',
        performanceInstrumentationEnabled: options.performanceInstrumentationEnabled ?? false,
      }
    );
    this.ensureCapacity(512);
  }

  public setOutboundListener(listener: ((msg: WorkletOutboundMessage) => void) | null): void {
    this.outboundListener = listener;
  }

  public reconfigureSampleRate(sampleRateHz: number, projectSampleRateHz?: number): void {
    const targetProjectRate = projectSampleRateHz ?? this.projectSampleRateHz;
    if (sampleRateHz === this.sampleRateHz && targetProjectRate === this.projectSampleRateHz) {
      return;
    }
    this.sampleRateHz = sampleRateHz;
    this.projectSampleRateHz = targetProjectRate;
    this.core = new WorkletProcessorCore(
      sampleRateHz,
      (msg) => {
        this.outboundListener?.(msg);
      },
      undefined,
      undefined,
      {
        projectSampleRate: targetProjectRate,
        performanceProfile: 'low-latency',
      }
    );
  }

  public handleInboundMessage(msg: WorkletInboundMessage): void {
    this.core.handleMessage(msg);
  }

  public processInterleavedBlock(
    interleavedInput: Float32Array,
    frames: number,
    inputChannels: number
  ): Float32Array {
    if (frames <= 0) {
      return this.interleavedOut.subarray(0, 0);
    }
    this.ensureCapacity(frames);
    const chCount = Math.max(1, Math.min(inputChannels, MAX_NATIVE_CHANNELS));

    for (let ch = 0; ch < MAX_NATIVE_CHANNELS; ch++) {
      this.planarIn[ch].fill(0, 0, frames);
    }

    for (let i = 0; i < frames; i++) {
      const base = i * chCount;
      for (let ch = 0; ch < chCount; ch++) {
        this.planarIn[ch][i] = interleavedInput[base + ch] ?? 0;
      }
    }

    const t0 = readNowUs();
    this.core.process(this.planarIn, this.planarOutL, this.planarOutR, frames);
    const dt = Math.max(0, readNowUs() - t0);

    this.totalBlocksProcessed += 1;
    this.totalProcessUs += dt;
    if (dt > this.maxProcessUs) {
      this.maxProcessUs = dt;
    }

    for (let i = 0; i < frames; i++) {
      const base = i * 2;
      this.interleavedOut[base] = this.planarOutL[i];
      this.interleavedOut[base + 1] = this.planarOutR[i];
    }

    return this.interleavedOut.subarray(0, frames * 2);
  }

  public getTotalBlocksProcessed(): number {
    return this.totalBlocksProcessed;
  }

  public getTimingStats(): NativeDspTimingStats {
    return {
      dspAvgUs:
        this.totalBlocksProcessed > 0 ? this.totalProcessUs / this.totalBlocksProcessed : 0,
      dspMaxUs: this.maxProcessUs,
      blocksProcessed: this.totalBlocksProcessed,
    };
  }

  public dispose(): void {
    this.core.handleMessage({ type: 'dispose' });
    this.outboundListener = null;
  }

  private ensureCapacity(frames: number): void {
    if (frames <= this.scratchCap) return;
    const nextCap = Math.max(frames, 1024);
    this.planarIn = Array.from({ length: MAX_NATIVE_CHANNELS }, () => new Float32Array(nextCap));
    this.planarOutL = new Float32Array(nextCap);
    this.planarOutR = new Float32Array(nextCap);
    this.interleavedOut = new Float32Array(nextCap * 2);
    this.scratchCap = nextCap;
  }
}
