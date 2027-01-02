import type { Metadata } from "next";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
  title: "개인정보처리방침 — YouTube 탐색기",
  description: "YouTube 탐색기가 어떤 정보를 어디에 쓰고 저장하는지 설명합니다.",
};

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** 앱이 실제로 하는 일만 적는다. 저장하거나 보내는 정보가 바뀌면 이 페이지도 함께 고친다 */
export default function PrivacyPage() {
  return (
    <div className={styles.page}>
      <main>
        <a href="/">
          YouTube 탐색기로 돌아가기
        </a>
        <h1>개인정보처리방침</h1>
        <p className={styles.date}>시행일: 2027년 1월 2일</p>
        <p>
          YouTube 탐색기는 YouTube 플레이리스트를 파일처럼 정리하는 웹 앱입니다. 개발자의 서버에는 이용자의 계정 정보나 YouTube
          데이터를 저장하지 않습니다. 광고와 방문자 분석 도구도 쓰지 않습니다.
        </p>

        <Section title="Google 계정에서 쓰는 정보">
          <p>Google 계정으로 로그인하면 YouTube 계정 관리 권한을 요청합니다. 이 권한은 다음 기능에만 씁니다.</p>
          <ul>
            <li>채널 이름과 프로필 사진을 화면에 표시합니다.</li>
            <li>플레이리스트와 그 안의 동영상 정보를 불러옵니다.</li>
            <li>이용자가 지시한 대로 플레이리스트를 만들고, 고치고, 지우고, 동영상을 추가하거나 옮깁니다.</li>
          </ul>
          <p>비밀번호는 Google에만 입력하며 이 앱은 볼 수 없습니다.</p>
        </Section>

        <Section title="저장하는 곳과 기간">
          <ul>
            <li>
              <b>로그인 유지 정보:</b> 암호화해 이용자의 브라우저 쿠키에 저장합니다. 로그아웃하면 지우고, 접속하지 않으면 최대 400일 뒤에
              사라집니다. 로그인하거나 로그인을 갱신할 때 서버를 거치지만 서버에 저장하지 않습니다.
            </li>
            <li>
              <b>임시 접근 토큰:</b> 약 1시간 동안 쓸 수 있으며 브라우저 탭에 저장합니다. 탭을 닫거나 로그아웃하면 사라집니다.
            </li>
            <li>
              <b>앱 사용 정보:</b> 최근 항목, 즐겨찾기, 휴지통, 설정, API 사용량, 데모 데이터를 브라우저에 저장합니다. 최근 항목과 휴지통에는
              플레이리스트와 동영상의 제목 같은 YouTube 정보가 들어 있습니다. 로그아웃해도 남으며, 브라우저 설정에서 이 사이트의 데이터를
              지우면 모두 사라집니다.
            </li>
          </ul>
        </Section>

        <Section title="다른 회사와 주고받는 정보">
          <p>이용자의 정보를 팔거나 광고에 쓰지 않습니다. 앱이 동작하는 데 필요한 다음 서비스와만 통신합니다.</p>
          <ul>
            <li>
              <b>Google과 YouTube:</b> 이 앱은 YouTube API 서비스를 사용합니다. 로그인, 플레이리스트 관리, 동영상 재생과 미리보기 이미지를 위해
              브라우저가 Google에 연결하며, 이때 Google이 쿠키를 쓰거나 IP 주소 같은 접속 정보를 처리할 수 있습니다. 이 앱을 쓰면{" "}
              <A href="https://www.youtube.com/t/terms">YouTube 서비스 약관</A>이 적용되고, Google의 정보 처리는{" "}
              <A href="https://policies.google.com/privacy">Google 개인정보처리방침</A>을 따릅니다.
            </li>
            <li>
              <b>Vercel:</b> 앱을 제공하는 호스팅 회사입니다. 접속할 때 IP 주소와 브라우저 종류 같은 기록을 처리할 수 있으며, 이는{" "}
              <A href="https://vercel.com/legal/privacy-policy">Vercel 개인정보처리방침</A>을 따릅니다.
            </li>
          </ul>
        </Section>

        <Section title="Google 사용자 데이터 정책 준수">
          <p>
            이 앱이 Google API에서 받은 정보를 사용하고 다른 앱에 전송하는 방식은 제한적 사용 요건을 포함한{" "}
            <A href="https://developers.google.com/terms/api-services-user-data-policy">Google API 서비스 사용자 데이터 정책</A>을 준수합니다.
          </p>
        </Section>

        <Section title="권한을 취소하고 정보를 지우는 방법">
          <ul>
            <li>앱에서 로그아웃하면 그 브라우저의 로그인 정보가 지워집니다.</li>
            <li>
              <A href="https://myaccount.google.com/connections">Google 계정의 연결된 앱</A>에서 권한을 취소하면 모든 기기에서 앱이 계정에
              접근할 수 없게 됩니다.
            </li>
            <li>브라우저 설정에서 이 사이트의 데이터를 지우면 남아 있는 앱 사용 정보가 모두 사라집니다.</li>
          </ul>
        </Section>

        <Section title="문의와 변경">
          <p>
            개인정보에 관한 문의는 Google 로그인 동의 화면에서 앱 이름을 누르면 나오는 개발자 이메일로 보내거나{" "}
            <A href="https://github.com/yutaejeong/youtube-playlist-manager/issues">GitHub</A>에 남겨 주세요. GitHub에 쓴 글은 누구나 볼 수
            있으니 개인정보는 적지 마세요.
          </p>
          <p>이 방침이 바뀌면 이 페이지에 새 내용과 시행일을 표시합니다.</p>
        </Section>
      </main>
    </div>
  );
}
