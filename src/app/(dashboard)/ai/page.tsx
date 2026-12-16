'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Cpu, BookOpen, MessageCircle } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { AiConfig } from '@/components/ai/ai-config';
import { AiScheduleCard } from '@/components/ai/ai-schedule';
import { AiEscalationCard } from '@/components/ai/ai-escalation';
import { KnowledgeManager } from '@/components/ai/knowledge-manager';
import { AiTryChat } from '@/components/ai/ai-try-chat';

const TAB_VALUES = ['config', 'knowledge', 'try'] as const;
type TabValue = (typeof TAB_VALUES)[number];

function isTabValue(v: string | null): v is TabValue {
  return !!v && (TAB_VALUES as readonly string[]).includes(v);
}

export default function AiHubPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const queryTab = searchParams.get('tab');
  const tab: TabValue = isTabValue(queryTab) ? queryTab : 'config';

  const onChange = (next: TabValue) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`/ai?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">AI Hub</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Tell your assistant about your business, add what it should know, then try it before customers do.
        </p>
      </div>

      <Tabs value={tab} onValueChange={(v) => onChange(v as TabValue)}>
        <TabsList className="bg-card border border-border">
          <TabsTrigger
            value="config"
            className="data-active:bg-muted data-active:text-primary text-muted-foreground"
          >
            <Cpu className="size-4" />
            Configuration
          </TabsTrigger>
          <TabsTrigger
            value="knowledge"
            className="data-active:bg-muted data-active:text-primary text-muted-foreground"
          >
            <BookOpen className="size-4" />
            Knowledge Base
          </TabsTrigger>
          <TabsTrigger
            value="try"
            className="data-active:bg-muted data-active:text-primary text-muted-foreground"
          >
            <MessageCircle className="size-4" />
            Try it
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config" className="mt-6">
          <div className="space-y-6">
            <AiConfig />
            <AiScheduleCard />
            <AiEscalationCard />
          </div>
        </TabsContent>

        <TabsContent value="knowledge" className="mt-6">
          <KnowledgeManager />
        </TabsContent>

        <TabsContent value="try" className="mt-6">
          <AiTryChat />
        </TabsContent>
      </Tabs>
    </div>
  );
}
