import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export default function App() {
    // Mockovaná data - v reálném nasazení by pocházela z Overwolf Profile/Tracker API
    const playerStats = {
        username: "Daiviis#EUW",
        rank: "Ascendant 2",
        rr: 74,
        level: 142,
        kdRatio: 1.15,
        winRate: 54.2,
        headshotPercent: 28.5,
        mainAgents: ["Jett", "Reyna", "Omen"]
    };
    const styles = {
        container: {
            width: '100vw',
            height: '100vh',
            backgroundColor: '#0f1923', // Valorant dark theme background
            color: '#ece8e1', // Valorant off-white text
            fontFamily: '"Tungsten", "Arial", sans-serif',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            border: '1px solid #ff4655' // Valorant red accent border
        },
        header: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '20px 40px',
            borderBottom: '2px solid rgba(255, 70, 85, 0.3)',
            backgroundColor: 'rgba(255, 255, 255, 0.02)'
        },
        title: {
            margin: 0,
            fontSize: '28px',
            fontWeight: 'bold',
            textTransform: 'uppercase',
            letterSpacing: '2px',
            color: '#ff4655'
        },
        content: {
            display: 'flex',
            flex: 1,
            padding: '40px'
        },
        leftCol: {
            flex: '1',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRight: '1px solid rgba(255, 255, 255, 0.1)',
            paddingRight: '40px'
        },
        rightCol: {
            flex: '2',
            paddingLeft: '40px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center'
        },
        rankBadge: {
            width: '160px',
            height: '160px',
            backgroundColor: '#1f2e3c',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '4px solid #38e8ae', // Ascendant color accent
            boxShadow: '0 0 20px rgba(56, 232, 174, 0.2)',
            marginBottom: '20px',
            fontSize: '24px',
            fontWeight: 'bold',
            color: '#38e8ae'
        },
        username: {
            fontSize: '32px',
            margin: '0 0 10px 0',
            letterSpacing: '1px'
        },
        rankText: {
            fontSize: '24px',
            margin: '0 0 5px 0',
            color: '#38e8ae', // Ascendant color
            fontWeight: 'bold',
            textTransform: 'uppercase'
        },
        rrText: {
            fontSize: '18px',
            margin: 0,
            color: '#8b978f'
        },
        statsGrid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '20px',
            marginTop: '30px'
        },
        statBox: {
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            padding: '20px',
            borderLeft: '4px solid #ff4655',
            display: 'flex',
            flexDirection: 'column'
        },
        statLabel: {
            fontSize: '14px',
            color: '#8b978f',
            textTransform: 'uppercase',
            marginBottom: '8px',
            letterSpacing: '1px'
        },
        statValue: {
            fontSize: '28px',
            fontWeight: 'bold',
            color: '#ece8e1'
        },
        agentsContainer: {
            marginTop: '40px'
        },
        agentTags: {
            display: 'flex',
            gap: '10px',
            marginTop: '10px'
        },
        agentTag: {
            padding: '8px 16px',
            backgroundColor: 'rgba(255, 70, 85, 0.1)',
            color: '#ff4655',
            borderRadius: '4px',
            fontWeight: 'bold',
            fontSize: '14px',
            textTransform: 'uppercase'
        }
    };
    return (_jsxs("div", { style: styles.container, children: [_jsxs("header", { style: styles.header, children: [_jsx("h1", { style: styles.title, children: "Valorant Tracker // Pre-Game" }), _jsxs("div", { style: { fontSize: '18px', color: '#8b978f' }, children: ["Level ", playerStats.level] })] }), _jsxs("div", { style: styles.content, children: [_jsxs("div", { style: styles.leftCol, children: [_jsx("div", { style: styles.rankBadge, children: "ASC 2" }), _jsx("h2", { style: styles.username, children: playerStats.username }), _jsx("h3", { style: styles.rankText, children: playerStats.rank }), _jsxs("p", { style: styles.rrText, children: [playerStats.rr, " RR"] })] }), _jsxs("div", { style: styles.rightCol, children: [_jsx("div", { style: { fontSize: '24px', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '10px' }, children: "CURRENT ACT PERFORMANCE" }), _jsxs("div", { style: styles.statsGrid, children: [_jsxs("div", { style: styles.statBox, children: [_jsx("span", { style: styles.statLabel, children: "K/D Ratio" }), _jsx("span", { style: styles.statValue, children: playerStats.kdRatio })] }), _jsxs("div", { style: styles.statBox, children: [_jsx("span", { style: styles.statLabel, children: "Win Rate" }), _jsxs("span", { style: styles.statValue, children: [playerStats.winRate, "%"] })] }), _jsxs("div", { style: styles.statBox, children: [_jsx("span", { style: styles.statLabel, children: "Headshot Accuracy" }), _jsxs("span", { style: styles.statValue, children: [playerStats.headshotPercent, "%"] })] }), _jsxs("div", { style: styles.statBox, children: [_jsx("span", { style: styles.statLabel, children: "Matches Played" }), _jsx("span", { style: styles.statValue, children: "142" })] })] }), _jsxs("div", { style: styles.agentsContainer, children: [_jsx("div", { style: { fontSize: '16px', color: '#8b978f', textTransform: 'uppercase', letterSpacing: '1px' }, children: "Most Played Agents" }), _jsx("div", { style: styles.agentTags, children: playerStats.mainAgents.map(agent => (_jsx("div", { style: styles.agentTag, children: agent }, agent))) })] })] })] })] }));
}
