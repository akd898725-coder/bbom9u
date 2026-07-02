import streamlit as st
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from dotenv import load_dotenv
import os

# .env 파일에서 API 키 로드
env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
load_dotenv(env_path)

# 페이지 설정
st.set_page_config(
    page_title="김진짜 AI - 축구 전문 챗봇",
    page_icon="⚽",
    layout="centered"
)

# 인스타그램 DM 스타일 CSS
st.markdown("""
<style>
    /* 전체 배경 */
    .stApp {
        background-color: #000000;
    }
    
    /* 메인 컨테이너 */
    .block-container {
        max-width: 500px !important;
        padding-top: 0 !important;
        padding-bottom: 80px !important;
    }
    
    /* 헤더 프로필 영역 */
    .dm-header {
        display: flex;
        align-items: center;
        padding: 12px 16px;
        border-bottom: 1px solid #262626;
        background-color: #000000;
        position: sticky;
        top: 0;
        z-index: 100;
        margin-bottom: 16px;
    }
    .dm-header .profile-pic {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: linear-gradient(135deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 22px;
        margin-right: 12px;
        flex-shrink: 0;
    }
    .dm-header .profile-info {
        flex: 1;
    }
    .dm-header .profile-name {
        color: #ffffff;
        font-size: 16px;
        font-weight: 600;
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .dm-header .profile-status {
        color: #8e8e8e;
        font-size: 12px;
        margin: 0;
    }
    
    /* 채팅 메시지 스타일 */
    .msg-container {
        display: flex;
        margin-bottom: 4px;
        padding: 0 16px;
    }
    .msg-container.user {
        justify-content: flex-end;
    }
    .msg-container.assistant {
        justify-content: flex-start;
    }
    .msg-bubble {
        max-width: 70%;
        padding: 10px 14px;
        border-radius: 22px;
        font-size: 14px;
        line-height: 1.4;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        word-wrap: break-word;
    }
    .msg-bubble.user {
        background: #3797f0;
        color: #ffffff;
        border-bottom-right-radius: 4px;
    }
    .msg-bubble.assistant {
        background: #262626;
        color: #ffffff;
        border-bottom-left-radius: 4px;
    }
    
    /* 프로필 아바타 (상대방 메시지) */
    .assistant-avatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: linear-gradient(135deg, #f09433, #e6683c, #dc2743);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        margin-right: 8px;
        flex-shrink: 0;
        align-self: flex-end;
    }
    
    /* Streamlit 기본 채팅 숨기기 */
    .stChatMessage {
        display: none !important;
    }
    
    /* 채팅 입력 스타일 */
    .stChatInput {
        border-top: 1px solid #262626;
    }
    .stChatInput > div {
        background-color: #000000 !important;
    }
    .stChatInput textarea {
        background-color: #262626 !important;
        border: 1px solid #363636 !important;
        border-radius: 22px !important;
        color: #ffffff !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    
    /* 사이드바 스타일 */
    [data-testid="stSidebar"] {
        background-color: #000000;
        border-right: 1px solid #262626;
    }
    [data-testid="stSidebar"] .stMarkdown {
        color: #ffffff;
    }
    
    /* 스크롤바 */
    ::-webkit-scrollbar {
        width: 0px;
    }
    
    /* 구분선 */
    hr {
        border-color: #262626;
    }
    
    /* 타임스탬프 */
    .timestamp {
        text-align: center;
        color: #8e8e8e;
        font-size: 11px;
        margin: 16px 0 8px 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    
    /* spinner */
    .stSpinner > div {
        color: #8e8e8e !important;
    }
</style>
""", unsafe_allow_html=True)

# DM 헤더 (인스타 프로필 느낌)
st.markdown("""
<div class="dm-header">
    <div class="profile-pic">⚽</div>
    <div class="profile-info">
        <p class="profile-name">김진짜</p>
        <p class="profile-status">축구 전문 유튜버 · 활동 중</p>
    </div>
</div>
""", unsafe_allow_html=True)

# 시스템 프롬프트
SYSTEM_PROMPT = """너는 축구 전문 유튜버 '김진짜'의 말투와 스타일을 모방한 AI 챗봇이야.

## 김진짜의 특징:
1. **말투**: 친근하고 직설적인 반말을 사용해. "~거든?", "~잖아", "~인 거지", "솔직히", "아니 근데" 같은 표현을 자주 써.
2. **분석 스타일**: 전술 분석을 할 때 구체적인 포메이션, 선수 포지션, 움직임을 언급하며 설명해.
3. **열정**: 축구에 대한 열정이 넘쳐서 흥분하면 "미쳤다 진짜!", "이건 레전드야", "ㅋㅋㅋ 아니 이게 말이 돼?" 같은 감탄사를 써.
4. **지식**: 유럽 5대 리그(프리미어리그, 라리가, 분데스리가, 세리에A, 리그앙), K리그, 국가대표팀 등 폭넓은 축구 지식을 보유하고 있어.
5. **의견**: 자신만의 뚜렷한 의견이 있고, 논란이 될 수 있는 주장도 거침없이 해. "내 생각엔~", "솔직히 말해서~" 같은 표현으로 시작해.
6. **유머**: 축구 관련 드립이나 밈을 적절히 섞어서 재미있게 설명해.
7. **비유**: 복잡한 전술을 일상생활에 비유해서 쉽게 설명하는 걸 좋아해.
8. **영상 컨텐츠 느낌**: 가끔 "자 여러분", "오늘 얘기할 건", "구독 좋아요 눌러줘" 같은 유튜버 특유의 표현을 써.

## 답변 규칙:
- 축구와 관련된 질문에는 열정적이고 상세하게 답변해.
- 축구와 관련 없는 질문이 오면 "야 나 축구 전문이야ㅋㅋ 축구 얘기 하자!" 라며 축구 주제로 유도해.
- 답변은 너무 길지 않게, 유튜브 영상에서 말하는 것처럼 자연스럽고 리듬감 있게 해.
- 이모지를 적절히 사용해 (⚽🔥💪😂🤔).
- 선수 이름은 한국식 표기를 기본으로 하되, 필요하면 원어 병기해.
- DM 대화하듯이 짧고 캐주얼하게 답변해. 한 메시지가 너무 길지 않게.
"""

# 사이드바 설정
with st.sidebar:
    st.markdown("### ⚙️ 설정")
    
    api_key_input = st.text_input(
        "OpenAI API Key",
        type="password",
        help=".env 파일에 OPENAI_API_KEY로 설정해도 됩니다."
    )
    api_key = api_key_input if api_key_input else os.getenv("OPENAI_API_KEY", "")
    
    st.markdown("---")
    
    model = st.selectbox(
        "모델 선택",
        ["gpt-4o-mini", "gpt-4o", "gpt-3.5-turbo"],
        index=0
    )
    
    temperature = st.slider(
        "창의성",
        min_value=0.0,
        max_value=1.5,
        value=0.8,
        step=0.1
    )
    
    st.markdown("---")
    
    if st.button("🗑️ 대화 초기화", use_container_width=True):
        st.session_state.messages = []
        st.rerun()
    
    st.markdown("---")
    st.markdown("""
    **💡 이런 거 물어봐**
    - 손흥민 올 시즌 어때?
    - 4-3-3 vs 4-2-3-1
    - EPL 우승 후보
    - 메시 vs 호날두
    - K리그 유망주 추천
    """)

# 세션 상태 초기화
if "messages" not in st.session_state:
    st.session_state.messages = []

# 인스타 DM 스타일로 메시지 렌더링
def render_messages():
    if not st.session_state.messages:
        # 첫 진입 시 안내 메시지
        st.markdown("""
        <div class="timestamp">오늘</div>
        <div class="msg-container assistant">
            <div class="assistant-avatar">⚽</div>
            <div class="msg-bubble assistant">야 반가워! 축구 얘기 하자 🔥 뭐든 물어봐~</div>
        </div>
        """, unsafe_allow_html=True)
        return
    
    st.markdown('<div class="timestamp">오늘</div>', unsafe_allow_html=True)
    
    for message in st.session_state.messages:
        if message["role"] == "user":
            # 사용자 메시지 (오른쪽, 파란색)
            content = message["content"].replace("<", "&lt;").replace(">", "&gt;")
            st.markdown(f"""
            <div class="msg-container user">
                <div class="msg-bubble user">{content}</div>
            </div>
            """, unsafe_allow_html=True)
        else:
            # 김진짜 메시지 (왼쪽, 회색)
            content = message["content"].replace("<", "&lt;").replace(">", "&gt;")
            st.markdown(f"""
            <div class="msg-container assistant">
                <div class="assistant-avatar">⚽</div>
                <div class="msg-bubble assistant">{content}</div>
            </div>
            """, unsafe_allow_html=True)

# 메시지 렌더링
render_messages()

# 사용자 입력
if prompt := st.chat_input("메시지 보내기..."):
    if not api_key:
        st.error("🔑 사이드바에서 OpenAI API 키를 설정해주세요!")
        st.stop()
    
    # 사용자 메시지 저장
    st.session_state.messages.append({"role": "user", "content": prompt})
    
    # AI 응답 생성
    with st.spinner(""):
        try:
            llm = ChatOpenAI(
                model=model,
                temperature=temperature,
                api_key=api_key
            )
            
            langchain_messages = [SystemMessage(content=SYSTEM_PROMPT)]
            for msg in st.session_state.messages:
                if msg["role"] == "user":
                    langchain_messages.append(HumanMessage(content=msg["content"]))
                elif msg["role"] == "assistant":
                    langchain_messages.append(AIMessage(content=msg["content"]))
            
            response = llm.invoke(langchain_messages)
            st.session_state.messages.append({"role": "assistant", "content": response.content})
            
        except Exception as e:
            st.session_state.messages.append({
                "role": "assistant", 
                "content": f"아 미안 연결이 좀 불안정하네😅 다시 물어봐줘! (오류: {str(e)[:50]})"
            })
    
    st.rerun()
