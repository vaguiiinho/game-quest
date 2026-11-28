import { SeasonForm } from '@/features/organizer/SeasonForm';
import { PageHeader } from '@/components/ui-rpg/PageHeader';

export const metadata = { title: 'Nova temporada | Organizador' };

export default function NewSeasonPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nova temporada" subtitle="Defina as regras da sua campanha." />
      <SeasonForm />
    </div>
  );
}
