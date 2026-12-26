import { ErrorBoundary } from '@/components/ErrorBoundary';
import { FirebaseProvider } from '@/components/FirebaseProvider';
import { CadenceApp } from '@/components/CadenceApp';

export default function HomePage() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <CadenceApp />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
