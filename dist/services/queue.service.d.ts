import { Job } from 'bullmq';
import { ExecutionOrder } from '../types/order.types';
export declare class QueueService {
    private orderQueue;
    private redis;
    constructor();
    addOrderToQueue(order: ExecutionOrder): Promise<Job<any, any, string> | null>;
    getQueueStatus(): Promise<{
        waiting: number;
        active: number;
        completed: number;
        failed: number;
        totalJobs: number;
    } | null>;
    removeJob(jobId: string): Promise<boolean>;
    pauseQueue(): Promise<void>;
    resumeQueue(): Promise<void>;
    cleanOldJobs(maxAge?: number): Promise<void>;
    private setupQueueEvents;
    close(): Promise<void>;
}
export declare const queueService: QueueService;
