import { Heading } from '@astryxdesign/core/Heading';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import jaJP from '@astryxdesign/core/locales/ja-JP.generated.js';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

// island ごとに React のルートが分かれて Theme が届かないので、画面全体をこの 1 つの island にする
export function App() {
  return (
    <InternationalizationProvider locale="ja-JP" messages={{ 'ja-JP': jaJP }}>
      <Theme theme={neutralTheme}>
        <main>
          <Heading level={1}>agentsbot の状態</Heading>
        </main>
      </Theme>
    </InternationalizationProvider>
  );
}
