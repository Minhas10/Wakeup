import BackHeader from '../../components/common/BackHeader.jsx';
import { useGoBack } from '../../hooks/useGoBack.js';

/** Full screen with a title and a back arrow, and no bottom menu. */
export default function DetailLayout({ title, action, children }) {
  const goBack = useGoBack();
  return (
    <main className="h-full overflow-y-auto px-5 pt-[calc(var(--safe-top)+0.75rem)] pb-[calc(var(--safe-bottom)+1.5rem)]">
      <div className="page-in mx-auto max-w-xl">
        <BackHeader title={title} action={action} onBack={goBack} />
        {children}
      </div>
    </main>
  );
}
