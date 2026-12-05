import { useApp } from './store/AppContext';
import { Layout } from './components/Layout';
import { TransactionDialog } from './components/TransactionDialog';
import { Dashboard } from './pages/Dashboard';
import { Premiums } from './pages/Premiums';
import { Claims } from './pages/Claims';
import { ClaimReview } from './pages/ClaimReview';
import { Stage3 } from './pages/Stage3';
import { Savings } from './pages/Savings';
import { Refunds } from './pages/Refunds';
import { Exits } from './pages/Exits';
import { Roles } from './pages/Roles';
import { Time } from './pages/Time';
import { Termination } from './pages/Termination';
import { History } from './pages/History';

export default function App() {
  const { page, snapshot } = useApp();
  if (snapshot && snapshot.bootstrap.phase !== 'ACTIVATED') return <Layout><Roles /><TransactionDialog /></Layout>;
  const pages: Record<string, React.ReactNode> = {
    dashboard: <Dashboard />, premiums: <Premiums />, claims: <Claims />, 'claim-review': <ClaimReview />,
    stage3: <Stage3 />, savings: <Savings />, refunds: <Refunds />, exits: <Exits />, roles: <Roles />,
    time: <Time />, termination: <Termination />, history: <History />,
  };
  return <Layout>{pages[page] || pages.dashboard}<TransactionDialog /></Layout>;
}
