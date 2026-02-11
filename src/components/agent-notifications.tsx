'use client';

import { AgentNotification } from '@/lib/hooks/use-pipeline-stream';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface AgentNotificationsProps {
  notifications: AgentNotification[];
  onDismiss: (id: string) => void;
}

const severityStyles: Record<string, { badge: string; border: string; icon: string }> = {
  info: {
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    border: 'border-blue-200 bg-blue-50/50',
    icon: 'i',
  },
  warning: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    border: 'border-amber-200 bg-amber-50/50',
    icon: '!',
  },
  suggestion: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    border: 'border-emerald-200 bg-emerald-50/50',
    icon: '*',
  },
};

const severityLabels: Record<string, string> = {
  info: 'Info',
  warning: 'Warning',
  suggestion: 'Suggestion',
};

export function AgentNotifications({ notifications, onDismiss }: AgentNotificationsProps) {
  if (notifications.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-sm font-medium">Agent Observations</span>
        <Badge variant="secondary" className="text-xs">
          {notifications.length}
        </Badge>
      </div>
      {notifications.map((notif) => {
        const style = severityStyles[notif.severity] ?? severityStyles.info;
        return (
          <Card key={notif.id} className={`${style.border} border`}>
            <CardContent className="p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge className={`${style.badge} text-xs`} variant="outline">
                      {severityLabels[notif.severity]}
                    </Badge>
                    <span className="text-xs text-muted-foreground">Coordinator</span>
                  </div>
                  <p className="text-sm font-medium">{notif.observation}</p>
                  <p className="text-sm text-muted-foreground">{notif.suggestion}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                  onClick={() => onDismiss(notif.id)}
                >
                  ×
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
