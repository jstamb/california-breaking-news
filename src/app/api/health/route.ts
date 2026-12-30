import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Lightweight liveness check by default so probes/healthchecks never wake Neon.
// Pass ?db=1 to run an explicit database connectivity check.
export async function GET(request: NextRequest) {
  const checkDb = request.nextUrl.searchParams.get('db') === '1';
  const checks: Record<string, unknown> = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    env: {
      hasDbUrl: !!process.env.DATABASE_URL,
      nodeEnv: process.env.NODE_ENV,
    },
  };

  if (!checkDb) {
    return NextResponse.json(checks);
  }

  try {
    const startTime = Date.now();
    const result = await prisma.$queryRaw`SELECT 1 as test`;
    const dbLatency = Date.now() - startTime;

    checks.database = {
      connected: true,
      latency: `${dbLatency}ms`,
      result,
    };

    const postCount = await prisma.post.count();
    checks.posts = { count: postCount };

    return NextResponse.json(checks);
  } catch (error) {
    checks.status = 'unhealthy';
    checks.database = {
      connected: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };

    return NextResponse.json(checks, { status: 500 });
  }
}
