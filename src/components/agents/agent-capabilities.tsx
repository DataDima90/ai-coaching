'use client';

import Link from 'next/link';
import { Wrench, ArrowRight, ArrowLeft, Cpu } from 'lucide-react';
import type { AgentProfile } from '@/types/agent-profile';
import { AGENT_PROFILES } from '@/lib/agents/agent-profiles';
import { AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface AgentCapabilitiesProps {
  profile: AgentProfile;
}

export function AgentCapabilities({ profile }: AgentCapabilitiesProps) {
  return (
    <div className="glass-card rounded-2xl border border-border p-5 space-y-5">
      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Faehigkeiten & Zustaendigkeiten
      </h3>

      {/* Tools */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Wrench className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium">Tools</span>
        </div>
        <div className="space-y-2 ml-6">
          {profile.tools.map((tool) => (
            <div key={tool.name} className="text-sm">
              <code className="text-xs px-1.5 py-0.5 rounded bg-muted text-foreground font-mono">
                {tool.name}
              </code>
              <span className="text-muted-foreground ml-2">{tool.description}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Input / Output */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Input</span>
          </div>
          <p className="text-sm text-muted-foreground ml-6">{profile.input}</p>
        </div>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Output</span>
          </div>
          <p className="text-sm text-muted-foreground ml-6">{profile.output}</p>
        </div>
      </div>

      {/* Dependencies */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <span className="text-sm font-medium block mb-1.5">Bekommt Input von</span>
          <div className="flex flex-wrap gap-1.5 ml-0">
            {profile.dependencies.receivesFrom.length > 0 ? (
              profile.dependencies.receivesFrom.map((depId) => {
                const dep = AGENT_PROFILES[depId];
                const depTheme = AGENT_THEME_CLASSES[depId];
                return (
                  <Link key={depId} href={`/dashboard/agents/${depId}`}>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-xs gap-1 cursor-pointer hover:opacity-80 transition-opacity',
                        depTheme.text, depTheme.border, depTheme.bg
                      )}
                    >
                      <div className={cn('w-1.5 h-1.5 rounded-full', depTheme.dot)} />
                      {dep.name}
                    </Badge>
                  </Link>
                );
              })
            ) : (
              <span className="text-xs text-muted-foreground/60">Keine (empfaengt direkt vom Berater)</span>
            )}
          </div>
        </div>
        <div>
          <span className="text-sm font-medium block mb-1.5">Liefert Output an</span>
          <div className="flex flex-wrap gap-1.5 ml-0">
            {profile.dependencies.sendsTo.length > 0 ? (
              profile.dependencies.sendsTo.map((depId) => {
                const dep = AGENT_PROFILES[depId];
                const depTheme = AGENT_THEME_CLASSES[depId];
                return (
                  <Link key={depId} href={`/dashboard/agents/${depId}`}>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-xs gap-1 cursor-pointer hover:opacity-80 transition-opacity',
                        depTheme.text, depTheme.border, depTheme.bg
                      )}
                    >
                      <div className={cn('w-1.5 h-1.5 rounded-full', depTheme.dot)} />
                      {dep.name}
                    </Badge>
                  </Link>
                );
              })
            ) : (
              <span className="text-xs text-muted-foreground/60">Keine (Endpunkt der Pipeline)</span>
            )}
          </div>
        </div>
      </div>

      {/* Model Info */}
      <div className="flex items-center gap-2 pt-2 border-t border-border/50">
        <Cpu className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">
          {profile.model} · {profile.maxTokens.toLocaleString('de-DE')} Tokens
        </span>
      </div>
    </div>
  );
}
