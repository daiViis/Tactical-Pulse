import React from 'react';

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
      boxSizing: 'border-box' as const,
      display: 'flex',
      flexDirection: 'column' as const,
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
      textTransform: 'uppercase' as const,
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
      flexDirection: 'column' as const,
      alignItems: 'center',
      justifyContent: 'center',
      borderRight: '1px solid rgba(255, 255, 255, 0.1)',
      paddingRight: '40px'
    },
    rightCol: {
      flex: '2',
      paddingLeft: '40px',
      display: 'flex',
      flexDirection: 'column' as const,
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
      textTransform: 'uppercase' as const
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
      flexDirection: 'column' as const
    },
    statLabel: {
      fontSize: '14px',
      color: '#8b978f',
      textTransform: 'uppercase' as const,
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
      textTransform: 'uppercase' as const
    }
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>Valorant Tracker // Pre-Game</h1>
        <div style={{ fontSize: '18px', color: '#8b978f' }}>Level {playerStats.level}</div>
      </header>

      <div style={styles.content}>
        {/* Levý sloupec - Identita a Rank */}
        <div style={styles.leftCol}>
          <div style={styles.rankBadge}>
            ASC 2
          </div>
          <h2 style={styles.username}>{playerStats.username}</h2>
          <h3 style={styles.rankText}>{playerStats.rank}</h3>
          <p style={styles.rrText}>{playerStats.rr} RR</p>
        </div>

        {/* Pravý sloupec - Statistiky */}
        <div style={styles.rightCol}>
          <div style={{ fontSize: '24px', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '10px' }}>
            CURRENT ACT PERFORMANCE
          </div>
          
          <div style={styles.statsGrid}>
            <div style={styles.statBox}>
              <span style={styles.statLabel}>K/D Ratio</span>
              <span style={styles.statValue}>{playerStats.kdRatio}</span>
            </div>
            <div style={styles.statBox}>
              <span style={styles.statLabel}>Win Rate</span>
              <span style={styles.statValue}>{playerStats.winRate}%</span>
            </div>
            <div style={styles.statBox}>
              <span style={styles.statLabel}>Headshot Accuracy</span>
              <span style={styles.statValue}>{playerStats.headshotPercent}%</span>
            </div>
            <div style={styles.statBox}>
              <span style={styles.statLabel}>Matches Played</span>
              <span style={styles.statValue}>142</span>
            </div>
          </div>

          <div style={styles.agentsContainer}>
            <div style={{ fontSize: '16px', color: '#8b978f', textTransform: 'uppercase', letterSpacing: '1px' }}>
              Most Played Agents
            </div>
            <div style={styles.agentTags}>
              {playerStats.mainAgents.map(agent => (
                <div key={agent} style={styles.agentTag}>{agent}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
