'use client';

import { useRouter } from 'next/navigation';
import { Client } from '@/types/client';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MilestoneProgress } from '@/components/milestone-progress';
import { cn } from '@/lib/utils';

interface ClientCardProps {
  client: Client;
  onNavigate?: (id: string) => void;
}

export function ClientCard({ client, onNavigate }: ClientCardProps) {
  const router = useRouter();

  const handleClick = () => {
    if (onNavigate) {
      onNavigate(client.id);
    } else {
      router.push(`/clients/${client.id}`);
    }
  };

  return (
    <Card
      onClick={handleClick}
      className={cn(
        'cursor-pointer transition-all hover:shadow-lg',
        client.is_active
          ? 'opacity-100 border-border hover:border-primary/50'
          : 'opacity-60 border-border/50'
      )}
    >
      <CardHeader>
        <CardTitle>{client.name}</CardTitle>
        <CardDescription>
          <Badge variant="outline">{client.industry}</Badge>
        </CardDescription>
      </CardHeader>

      <CardContent>
        <MilestoneProgress currentMilestone={client.current_milestone} />
      </CardContent>
    </Card>
  );
}
