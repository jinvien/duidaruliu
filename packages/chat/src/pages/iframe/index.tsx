import BarHeader from '../../shell/BarHeader';
import { hostnameOf } from '../../utils/url';

const IframePage: React.FC<{ url: string; onBack: () => void }> = ({ url, onBack }) => {
  return (
    <div className="flex h-full flex-col bg-background">
      <BarHeader title={hostnameOf(url)} onBack={onBack} />
      <iframe src={url} className="min-h-0 w-full flex-1 border-0" title={url} />
    </div>
  );
};

export default IframePage;
