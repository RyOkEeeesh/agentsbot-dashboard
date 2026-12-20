import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import jaJP from '@astryxdesign/core/locales/ja-JP.generated.js';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

import { Dashboard } from '@/components/Dashboard';
import { useFeed, useNow } from '@/components/useFeed';

// island ごとに React のルートが分かれて Theme が届かないので、画面全体をこの 1 つの island にする
export function App() {
  const feeds = { reviewbot: useFeed('reviewbot'), fixbot: useFeed('fixbot') };
  const now = useNow();
  return (
    <InternationalizationProvider locale="ja-JP" messages={{ 'ja-JP': jaJP }}>
      <Theme theme={neutralTheme}>
        <Dashboard feeds={feeds} now={now} />
      </Theme>
    </InternationalizationProvider>
  );
}
