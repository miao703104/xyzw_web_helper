<template>
  <div class="camp-challenge-container" ref="exportDom">
    <!-- 顶部操作工具栏 -->
    <div class="toolbar">
      <div class="left">
        <n-tag :type="isMatchDay ? 'success' : 'info'" round size="small">
          {{ scheduleText }}
        </n-tag>
        <span class="match-title">营地挑战（30人俱乐部对决）</span>
        <n-radio-group
            v-model:value="selectedSide"
            size="small"
            style="margin-left: 12px"
        >
          <n-radio-button value="own">我方阵营阵容</n-radio-button>
          <n-radio-button value="opponent">敌方阵营阵容</n-radio-button>
        </n-radio-group>
      </div>
      <div class="right">
        <n-button
            size="small"
            :disabled="currentMemberList.length === 0 || exporting"
            :loading="exporting"
            @click="handleExportImage"
            class="action-btn"
        >
          <template #icon>
            <n-icon><CopyOutline /></n-icon>
          </template>
          导出长图
        </n-button>

        <n-button
            size="small"
            :disabled="loading"
            :loading="loading"
            @click="fetchCampChallengeData"
            class="action-btn refresh-btn"
        >
          <template #icon>
            <n-icon><RefreshOutline /></n-icon>
          </template>
          刷新战况
        </n-button>
      </div>
    </div>

    <!-- 双方俱乐部 VS 对决卡片 (参考蟠桃园科技倾角风) -->
    <div class="header-section" v-if="battleInfo">
      <div class="club-vs-container">
        <!-- 我方俱乐部 (左) -->
        <div
            class="club-info own"
            :class="{ 'highlight-side': selectedSide === 'own' }"
        >
          <div class="club-details">
            <div class="club-stats club-id-text">
              ID: {{ battleInfo.ownClub.id || "未知" }}
            </div>
            <div class="club-name-row">
              <span class="club-server own-server">{{
                  battleInfo.ownClub.serverId
                      ? `${battleInfo.ownClub.serverId}服`
                      : "本服"
                }}</span>
              <n-avatar
                  round
                  :size="36"
                  :src="battleInfo.ownClub.logo || '/icons/xiaoyugan.png'"
                  class="club-logo-inline"
              />
              <span class="club-name own-name">{{
                  battleInfo.ownClub.name || "我方俱乐部"
                }}</span>
            </div>
            <div class="club-stats club-power-text">
              {{ ownMembers.length }} 人 | {{ battleInfo.ownClub.quenchNum }} 红
              | {{ formatPower(battleInfo.ownClub.power) }} 战力
            </div>
            <div class="club-stats announcement club-announce-text">
              {{ battleInfo.ownClub.announcement || "暂无公会公告" }}
            </div>
          </div>
        </div>

        <!-- VS 徽章与排位赛况 -->
        <div class="vs-badge-container">
          <div class="vs-badge">
            <span class="vs-v">V</span><span class="vs-s">S</span>
          </div>
          <div class="rank-badge-text">
            <n-tag type="warning" size="small" round :bordered="false">
              {{ rankText }}
            </n-tag>
          </div>
        </div>

        <!-- 敌方俱乐部 (右) -->
        <div
            class="club-info opponent"
            :class="{ 'highlight-side': selectedSide === 'opponent' }"
        >
          <div class="club-details">
            <div class="club-stats club-id-text">
              ID: {{ battleInfo.opponentClub.id || "未知" }}
            </div>
            <div class="club-name-row">
              <span class="club-server opp-server">{{
                  battleInfo.opponentClub.serverId
                      ? `${battleInfo.opponentClub.serverId}服`
                      : "跨服"
                }}</span>
              <n-avatar
                  round
                  :size="36"
                  :src="battleInfo.opponentClub.logo || '/icons/xiaoyugan.png'"
                  class="club-logo-inline"
              />
              <span class="club-name opp-name">{{
                  battleInfo.opponentClub.name || "敌方对阵公会"
                }}</span>
            </div>
            <div class="club-stats club-power-text">
              {{ opponentMembers.length }} 人 |
              {{ battleInfo.opponentClub.quenchNum }} 红 |
              {{ formatPower(battleInfo.opponentClub.power) }} 战力
            </div>
            <div class="club-stats announcement club-announce-text">
              {{ battleInfo.opponentClub.announcement || "暂无对手公告" }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 营地挑战周期与双维度统计面板（当周对战信息周更新与当天对战信息） -->
    <div class="camp-statistics-section" v-if="battleInfo && rawClubData">
      <div class="stats-panels-grid">
        <!-- 左侧卡片：当周对战信息 (周更新机制，参考盐场月更新) -->
        <div class="stats-panel weekly-panel">
          <div class="panel-header">
            <div class="panel-title-group">
              <n-icon class="panel-icon"><CalendarOutline /></n-icon>
              <span class="panel-title">当周对战信息</span>
              <n-tag
                  size="tiny"
                  type="info"
                  round
                  :bordered="false"
                  class="cycle-tag"
              >
                周更新制 · 第 {{ weeklyStats.phase }} 期
              </n-tag>
            </div>
            <div class="panel-subtitle">
              周期: {{ weeklyStats.cycleRange }} (每周一刷新重置)
            </div>
          </div>

          <div class="stat-metrics-grid">
            <div class="metric-card">
              <div class="metric-label">公会本周总积分</div>
              <div class="metric-value highlight">
                {{ weeklyStats.weekScore }}<span class="metric-unit">分</span>
              </div>
            </div>
            <div class="metric-card">
              <div class="metric-label">公会排位段位</div>
              <div class="metric-value dan-value">
                {{ weeklyStats.danText }}
              </div>
            </div>
            <div class="metric-card">
              <div class="metric-label">个人本周战功</div>
              <div class="metric-value personal-score">
                {{ weeklyStats.personalScore
                }}<span class="metric-unit">分</span>
                <n-tag
                    size="tiny"
                    type="warning"
                    :bordered="false"
                    class="level-tag"
                >Lv.{{ weeklyStats.personalLevel }}</n-tag
                >
              </div>
            </div>
            <div class="metric-card">
              <div class="metric-label">个人本周战绩</div>
              <div class="metric-value win-stat">
                {{ weeklyStats.weekAttackCnt }}战{{ weeklyStats.weekWinCnt }}胜
                <span class="sub-rate">({{ weeklyStats.weekWinRate }}%)</span>
              </div>
            </div>
          </div>

          <!-- 本周赛程全景（周二/周三/周四对决公会与战力） -->
          <div class="weekly-schedule-bar" v-if="matchDayList.length > 0">
            <div class="schedule-title">本周排位赛程速览：</div>
            <div class="schedule-chips">
              <div
                  v-for="item in matchDayList"
                  :key="item.day"
                  class="schedule-chip"
                  :class="{ active: selectedMatchDay === item.day }"
                  @click="handleMatchDayChange(item.day)"
              >
                <div class="chip-day">{{ item.label }}</div>
                <div class="chip-opp-name" :title="item.name">
                  {{ item.name }}
                </div>
                <div class="chip-power">{{ formatPower(item.power) }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧卡片：当天对战信息 (今日对决战况统计) -->
        <div class="stats-panel daily-panel">
          <div class="panel-header">
            <div class="panel-title-group">
              <n-icon class="panel-icon flame"><FlameOutline /></n-icon>
              <span class="panel-title">当天公会对战信息</span>
              <n-tag
                  size="tiny"
                  :type="isMatchDay ? 'success' : 'default'"
                  round
                  :bordered="false"
              >
                {{ isMatchDay ? "今日交战中" : "非排位日" }}
              </n-tag>
            </div>
            <div class="panel-subtitle">
              今日对决对手:
              <span class="opp-highlight">{{
                  weeklyStats.todayOpponentName
                }}</span>
            </div>
          </div>

          <div class="stat-metrics-grid">
            <div class="metric-card">
              <div class="metric-label">我方总体出手胜率</div>
              <div class="metric-value win-stat">
                {{ todayCombatStats.ourClub.winRate }}%
                <span class="sub-rate"
                >({{ todayCombatStats.ourClub.wins }}胜/{{
                    todayCombatStats.ourClub.totalAttacks
                  }}刀)</span
                >
              </div>
            </div>
            <div class="metric-card">
              <div class="metric-label">对手总体出手胜率</div>
              <div class="metric-value opp-stat">
                {{ todayCombatStats.oppClub.winRate }}%
                <span class="sub-rate"
                >({{ todayCombatStats.oppClub.wins }}胜/{{
                    todayCombatStats.oppClub.totalAttacks
                  }}刀)</span
                >
              </div>
            </div>
            <div class="metric-card">
              <div class="metric-label">今日公会比分</div>
              <div class="metric-value highlight">
                {{ weeklyStats.dayScore }}
                <span class="sub-rate">vs {{ currentOppoDayScore }}</span>
              </div>
            </div>
            <div class="metric-card">
              <div class="metric-label">据点攻防态势</div>
              <div class="metric-value progress-value">
                攻破敌方{{ weeklyStats.defeatedCount }} / 敌方攻破我方{{
                  ownDefendDefeatedCount
                }}
                <span class="sub-rate">({{ weeklyStats.defeatedRate }}%)</span>
              </div>
            </div>
          </div>

          <!-- 敌方击破进度条 -->
          <div class="defense-progress-box">
            <div class="progress-info">
              <span>{{ weeklyStats.todayOpponentName }} 阵型击破进度</span>
              <span
              >已攻破敌方 {{ weeklyStats.defeatedCount }} /
                {{ weeklyStats.totalDefenders }} 据点 ({{
                  weeklyStats.defeatedRate
                }}%)</span
              >
            </div>
            <n-progress
                type="line"
                :percentage="Number(weeklyStats.defeatedRate) || 0"
                :show-indicator="false"
                :stroke-width="8"
                status="error"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- 4 大多维战术视图切换 Tab -->
    <div class="view-tabs-container" v-if="battleInfo && !loading">
      <!-- 平铺按钮切换（原 n-tabs segment 标签文字不渲染） -->
      <n-button
          v-for="tab in viewTabs"
          :key="tab.name"
          size="small"
          :type="activeViewTab === tab.name ? 'primary' : 'default'"
          @click="activeViewTab = tab.name"
      >
        <span class="tab-item-content">{{ tab.label }}</span>
      </n-button>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="loading-state">
      <n-spin size="large">
        <template #description
        >正在加载{{
            selectedSide === "opponent" ? "敌方" : "我方"
          }}真实营地布阵数据 ({{ progressText }})...</template
        >
      </n-spin>
    </div>

    <!-- 视图内容区域 -->
    <div v-else-if="currentMemberList.length > 0" class="views-content-wrapper">
      <!-- ================= 视图 1：今日战场据点沙盘 (击破图表) ================= -->
      <div v-if="activeViewTab === 'battleMap'" class="battle-map-section">
        <!-- 控制栏与筛选器 -->
        <div class="map-control-bar">
          <div class="map-side-indicator">
            <span class="indicator-title">
              {{
                selectedSide === "opponent"
                    ? "💥 敌方防守据点沙盘"
                    : "🛡️ 我方防守据点沙盘"
              }}
            </span>
            <span class="indicator-sub">
              ({{
                selectedSide === "opponent"
                    ? "点击对手可查看其被攻击防守战报"
                    : "点击我方成员可查看其主动进攻与防守战报"
              }})
            </span>
          </div>
          <div class="map-metrics-summary">
            <n-tag type="info" size="small" round :bordered="false">
              总据点: {{ mapStats.total }}
            </n-tag>
            <n-tag type="success" size="small" round :bordered="false">
              坚守存活: {{ mapStats.aliveCount }} 人
            </n-tag>
            <n-tag type="error" size="small" round :bordered="false">
              已被击破: {{ mapStats.defeatedCount }} 人 ({{
                mapStats.defeatedRate
              }}%)
            </n-tag>
          </div>
          <div class="map-filters-group">
            <n-radio-group v-model:value="mapFilter" size="small">
              <n-radio-button value="all"
              >全部 ({{ mapStats.total }})</n-radio-button
              >
              <n-radio-button value="alive"
              >🛡️ 仅坚守 ({{ mapStats.aliveCount }})</n-radio-button
              >
              <n-radio-button value="defeated"
              >💥 仅击破 ({{ mapStats.defeatedCount }})</n-radio-button
              >
            </n-radio-group>
            <n-select
                v-model:value="mapSort"
                :options="mapSortOptions"
                size="small"
                style="width: 175px; margin-left: 8px"
            />
          </div>
        </div>

        <!-- 30 人据点卡片网格（按 1/2/3 区分区展示，每区独立标题头与击破进度） -->
        <div class="fortress-zones">
          <div
              v-for="zoneGroup in zoneMapGroups"
              :key="zoneGroup.zone"
              class="fortress-zone-block"
          >
            <!-- 分区标题头：区域名 + 据点区间 + 坚守/击破统计 + 击破进度条 -->
            <div class="zone-header">
              <div class="zone-header-left">
                <span class="zone-title">{{ zoneGroup.label }}</span>
                <span class="zone-range">{{ zoneGroup.range }} 据点</span>
              </div>
              <div class="zone-stats">
                <n-tag size="tiny" type="success" round :bordered="false">
                  🛡️ 坚守 {{ zoneGroup.aliveCount }}
                </n-tag>
                <n-tag size="tiny" type="error" round :bordered="false">
                  💥 击破 {{ zoneGroup.defeatedCount }}
                </n-tag>
                <div class="zone-progress">
                  <n-progress
                      type="line"
                      :percentage="zoneGroup.defeatedRate"
                      :show-indicator="false"
                      :height="6"
                      status="error"
                  />
                </div>
                <span class="zone-rate-text">
                  {{ zoneGroup.defeatedRate }}%
                </span>
              </div>
            </div>

            <div class="fortress-grid">
              <div
                  v-for="item in zoneGroup.members"
                  :key="
                  'slot_' +
                  item.slot +
                  '_' +
                  item.id +
                  '_' +
                  (item.mirror ? 'mirror' : 'real')
                "
                  class="fortress-card"
                  :class="{
                  'is-defeated': item.defeated,
                  'is-alive': !item.defeated,
                  'is-mirror': item.mirror,
                }"
                  @click="openDuelModal(item)"
              >
                <!-- 镜像角标（仅镜像据点显示） -->
                <div v-if="item.mirror" class="mirror-ribbon">镜像</div>

                <!-- 卡片头部：据点编号 + 状态章 -->
                <div class="card-header-bar">
                  <span class="slot-badge">#{{ item.slot || "?" }}</span>
                  <span
                      class="stamp"
                      :class="item.defeated ? 'stamp-defeated' : 'stamp-alive'"
                  >
                    {{ item.defeated ? "💥 已攻破" : "🛡️ 坚守中" }}
                  </span>
                </div>

                <!-- 卡片主体：头像 + 主信息 -->
                <div class="card-body">
                  <div class="avatar-box">
                    <n-avatar
                        round
                        :size="48"
                        :src="item.headImg || '/icons/xiaoyugan.png'"
                        class="fortress-avatar"
                    />
                    <span
                        v-if="item.redQuench > 0"
                        class="red-quench-badge"
                    >{{ item.redQuench }}红</span
                    >
                  </div>
                  <div class="member-detail">
                    <div class="member-name" :title="item.name">
                      {{ item.name }}
                    </div>
                    <div class="member-power">
                      {{ formatPower(item.power) }}
                    </div>
                    <div class="member-meta">
                      <n-tag size="tiny" :bordered="false" type="info">
                        {{ item.lineupType || "常规阵容" }}
                      </n-tag>
                    </div>
                  </div>
                </div>

                <!-- 卡片底部：交战统计 + 操作引导 -->
                <div class="card-footer-bar">
                  <div class="combat-stat-text">
                    <span class="stat-cell">
                      遭遇 <b>{{ item.challengeCnt || 0 }}</b>
                    </span>
                    <span class="stat-divider">|</span>
                    <span
                        class="stat-cell"
                        :class="{ 'stat-danger': (item.failCnt || 0) > 0 }"
                    >
                      失守 <b>{{ item.failCnt || 0 }}</b>
                    </span>
                  </div>
                  <div class="card-action-hint">
                    查看流水 <span class="arrow">→</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ================= 视图 2：今日公会对战详细 (催刀督战) ================= -->
      <div
          v-else-if="activeViewTab === 'todayDetails'"
          class="today-details-section"
      >
        <!-- 双方公会今日比分与总体出手胜率对决横幅 -->
        <div class="today-versus-score-banner">
          <div class="banner-sides-row">
            <!-- 我方公会 -->
            <div class="side-score-box own-score-box">
              <div class="club-title">
                <n-avatar
                    round
                    :size="28"
                    :src="battleInfo.ownClub.logo || '/icons/xiaoyugan.png'"
                />
                <span>{{ battleInfo.ownClub.name }} (我方)</span>
              </div>
              <div class="score-display">
                <span class="score-num own-text">{{
                    weeklyStats.dayScore
                  }}</span>
                <span class="score-label">今日积分</span>
              </div>
              <div class="combat-rate-display">
                <span class="rate-num"
                >{{ todayCombatStats.ourClub.winRate }}% /
                  {{ todayCombatStats.ourClub.defWinRate }}%</span
                >
                <span class="rate-label">出手 / 防守胜率</span>
                <span class="rate-detail"
                >(出{{ todayCombatStats.ourClub.wins }}胜{{
                    todayCombatStats.ourClub.losses
                  }}负·共{{ todayCombatStats.ourClub.totalAttacks }}刀 / 守{{
                    todayCombatStats.ourClub.defWins
                  }}胜{{ todayCombatStats.ourClub.defLosses }}负·共{{
                    todayCombatStats.ourClub.defTotal
                  }}次)</span
                >
              </div>
              <div class="sub-stat">
                攻破敌方: {{ weeklyStats.defeatedCount }} /
                {{ weeklyStats.totalDefenders }} 据点 ({{
                  weeklyStats.defeatedRate
                }}%)
              </div>
            </div>

            <!-- VS 分割线 -->
            <div class="vs-divider">
              <div class="vs-text-styled">VS</div>
              <div
                  class="score-gap-badge"
                  :class="{
                  lead:
                    Number(weeklyStats.dayScore) >=
                    Number(currentOppoDayScore),
                  lag:
                    Number(weeklyStats.dayScore) < Number(currentOppoDayScore),
                }"
              >
                {{
                  Number(weeklyStats.dayScore) >= Number(currentOppoDayScore)
                      ? `领先 ${
                          Number(weeklyStats.dayScore) -
                          Number(currentOppoDayScore)
                      } 分`
                      : `落后 ${
                          Number(currentOppoDayScore) -
                          Number(weeklyStats.dayScore)
                      } 分`
                }}
              </div>
            </div>

            <!-- 对手公会 -->
            <div class="side-score-box oppo-score-box">
              <div class="club-title">
                <n-avatar
                    round
                    :size="28"
                    :src="battleInfo.opponentClub.logo || '/icons/xiaoyugan.png'"
                />
                <span>{{ battleInfo.opponentClub.name }} (对手)</span>
              </div>
              <div class="score-display">
                <span class="score-num oppo-text">{{
                    currentOppoDayScore
                  }}</span>
                <span class="score-label">今日积分</span>
              </div>
              <div class="combat-rate-display oppo-rate">
                <span class="rate-num"
                >{{ todayCombatStats.oppClub.winRate }}% /
                  {{ todayCombatStats.oppClub.defWinRate }}%</span
                >
                <span class="rate-label">出手 / 防守胜率</span>
                <span class="rate-detail"
                >(出{{ todayCombatStats.oppClub.wins }}胜{{
                    todayCombatStats.oppClub.losses
                  }}负·共{{ todayCombatStats.oppClub.totalAttacks }}刀 / 守{{
                    todayCombatStats.oppClub.defWins
                  }}胜{{ todayCombatStats.oppClub.defLosses }}负·共{{
                    todayCombatStats.oppClub.defTotal
                  }}次)</span
                >
              </div>
              <div class="sub-stat">
                敌方攻破我方: {{ ownDefendDefeatedCount }} /
                {{ ownMembers.length }} 据点
              </div>
            </div>
          </div>

          <!-- 双方出手胜率对比对决条 -->
          <div class="combat-comparison-bar-container">
            <div class="comparison-bar-header">
              <span class="bar-left-text"
              >我方出手胜率 {{ todayCombatStats.ourClub.winRate }}% ({{
                  todayCombatStats.ourClub.totalAttacks
                }}刀)</span
              >
              <span class="bar-center-title">⚔️ 双方出刀总体胜率对比</span>
              <span class="bar-right-text"
              >对手出手胜率 {{ todayCombatStats.oppClub.winRate }}% ({{
                  todayCombatStats.oppClub.totalAttacks
                }}刀)</span
              >
            </div>
            <div class="comparison-progress-track">
              <div
                  class="comparison-fill-left"
                  :style="{
                  width: `${Number(todayCombatStats.ourClub.winRate) || 0}%`,
                }"
              ></div>
              <div
                  class="comparison-fill-right"
                  :style="{
                  width: `${Number(todayCombatStats.oppClub.winRate) || 0}%`,
                }"
              ></div>
            </div>
            <!-- 防守维度对比：复用现有对比条样式，不新增 CSS 类 -->
            <div class="comparison-bar-header">
              <span class="bar-left-text"
              >我方防守胜率 {{ todayCombatStats.ourClub.defWinRate }}% ({{
                  todayCombatStats.ourClub.defTotal
                }}次)</span
              >
              <span class="bar-center-title">🛡️ 双方防守总体胜率对比</span>
              <span class="bar-right-text"
              >对手防守胜率 {{ todayCombatStats.oppClub.defWinRate }}% ({{
                  todayCombatStats.oppClub.defTotal
                }}次)</span
              >
            </div>
            <div class="comparison-progress-track">
              <div
                  class="comparison-fill-left"
                  :style="{
                  width: `${
                    Number(todayCombatStats.ourClub.defWinRate) || 0
                  }%`,
                }"
              ></div>
              <div
                  class="comparison-fill-right"
                  :style="{
                  width: `${
                    Number(todayCombatStats.oppClub.defWinRate) || 0
                  }%`,
                }"
              ></div>
            </div>
          </div>
        </div>

        <!-- 督战催刀大卡片 (真实 0/3次未动刀 与 1~2/3次未打满 精确统计) -->
        <div class="attendance-control-panel">
          <div class="attendance-header">
            <div class="att-title-group">
              <n-icon class="att-icon"><FlameOutline /></n-icon>
              <span class="att-title">公会今日出刀督促台</span>
              <n-tag
                  size="small"
                  :type="
                  attendanceStats.unattackedCount === 0 &&
                  attendanceStats.incompleteCount === 0
                    ? 'success'
                    : 'warning'
                "
                  round
                  :bordered="false"
              >
                满刀率: {{ attendanceStats.completedRate }}% ({{
                  attendanceStats.completedCount
                }}/{{ attendanceStats.total }})
              </n-tag>
            </div>
            <div class="att-actions">
              <n-button
                  type="error"
                  size="small"
                  round
                  @click="copyUnattackedList"
                  :disabled="attendanceStats.unattackedCount === 0"
                  style="margin-right: 8px"
              >
                <template #icon>
                  <n-icon><CopyOutline /></n-icon>
                </template>
                复制未动刀名单 (0/3次 · {{ attendanceStats.unattackedCount }}人)
              </n-button>
              <n-button
                  type="warning"
                  size="small"
                  round
                  @click="copyIncompleteList"
                  :disabled="attendanceStats.incompleteCount === 0"
              >
                <template #icon>
                  <n-icon><CopyOutline /></n-icon>
                </template>
                复制未打满名单 (1~2/3次 ·
                {{ attendanceStats.incompleteCount }}人)
              </n-button>
            </div>
          </div>

          <div class="attendance-body">
            <!-- 0 刀未动成员 (0/3) -->
            <div
                class="unattacked-preview-box"
                v-if="attendanceStats.unattackedCount > 0"
                style="margin-bottom: 10px"
            >
              <span class="box-label error-label"
              >🛑 0 刀未动成员（{{
                  attendanceStats.unattackedCount
                }}人，急需催刀）：</span
              >
              <div class="unattacked-tags">
                <n-tag
                    v-for="m in attendanceStats.unattacked"
                    :key="
                    'unattacked_' +
                    m.slot +
                    '_' +
                    m.id +
                    '_' +
                    (m.mirror ? 'mirror' : 'real')
                  "
                    size="small"
                    type="error"
                    :bordered="false"
                    class="member-reminder-tag"
                    @click="openDuelModal(m)"
                >
                  {{ m.name }}
                  <span v-if="m.mirror" style="color: #f0a020">(镜像)</span>
                  ({{ formatPower(m.power) }} · 0/3次)
                </n-tag>
              </div>
            </div>

            <!-- 未打满成员 (1~2/3) -->
            <div
                class="unattacked-preview-box"
                v-if="attendanceStats.incompleteCount > 0"
                style="margin-bottom: 10px"
            >
              <span class="box-label warning-label"
              >⚠️ 未打满成员（{{
                  attendanceStats.incompleteCount
                }}人，仍有剩余免费挑战机会）：</span
              >
              <div class="unattacked-tags">
                <n-tag
                    v-for="m in attendanceStats.incomplete"
                    :key="
                    'incomplete_' +
                    m.slot +
                    '_' +
                    m.id +
                    '_' +
                    (m.mirror ? 'mirror' : 'real')
                  "
                    size="small"
                    type="warning"
                    :bordered="false"
                    class="member-reminder-tag"
                    @click="openDuelModal(m)"
                >
                  {{ m.name }}
                  <span v-if="m.mirror" style="color: #f0a020">(镜像)</span>
                  (出战{{ m.realAttackCnt }}/3次 · 剩{{
                    3 - m.realAttackCnt
                  }}次)
                </n-tag>
              </div>
            </div>

            <!-- 全员打满提示 -->
            <div
                class="all-attacked-box"
                v-if="
                attendanceStats.unattackedCount === 0 &&
                attendanceStats.incompleteCount === 0
              "
            >
              <n-tag size="medium" type="success" :bordered="false">
                🎉 太强了！我方 30 名成员今日免费挑战次数已全部出战打满！
              </n-tag>
            </div>
          </div>
        </div>

        <!-- 30人今日出战详细大宽表 -->
        <div class="table-card">
          <div class="table-header-title">
            <div class="header-left">
              <span>我方俱乐部 30 人今日战绩详表</span>
              <span class="sub-hint"
              >点击角色名称或操作按钮可查看被挑战战报</span
              >
            </div>
            <div class="header-right-sort">
              <span class="sort-label">排序维度：</span>
              <n-radio-group v-model:value="todaySortBy" size="small">
                <n-radio-button value="score">🏆 贡献排名</n-radio-button>
                <n-radio-button value="attackWinRate"
                >🎯 出手胜率排名</n-radio-button
                >
                <n-radio-button value="defWinRate"
                >🛡️ 防守胜率排名</n-radio-button
                >
              </n-radio-group>
            </div>
          </div>
          <n-data-table
              :columns="todayTableColumns"
              :data="sortedTodayMembers"
              :row-key="
              (row: any) =>
                'slot_' +
                (row.slot || '') +
                '_' +
                row.id +
                '_' +
                (row.mirror ? 'mirror' : 'real')
            "
              :bordered="false"
              size="small"
              striped
              :scroll-x="900"
              class="camp-data-table"
          />
        </div>
      </div>

      <!-- ================= 视图 3：当周全员战绩 & 排位天梯 ================= -->
      <div
          v-else-if="activeViewTab === 'weekRoster'"
          class="week-roster-section"
      >
        <!-- 4 公会排位天梯榜 -->
        <div class="group-rank-section" v-if="groupRankData.length > 0">
          <div class="section-title">
            <n-icon><TrophyOutline /></n-icon>
            <span>本组 4 俱乐部排位天梯榜 (周总积分天梯)</span>
          </div>
          <div class="group-rank-grid">
            <div
                v-for="(club, idx) in groupRankData"
                :key="club.id || idx"
                class="group-rank-card"
                :class="{
                'is-own-club': club.id === battleInfo.ownClub.id,
                'rank-1': idx === 0,
                'rank-2': idx === 1,
                'rank-3': idx === 2,
              }"
            >
              <div class="rank-badge-num">
                {{
                  idx === 0
                      ? "🥇 冠军位"
                      : idx === 1
                          ? "🥈 亚军位"
                          : idx === 2
                              ? "🥉 季军位"
                              : "第 4 名"
                }}
              </div>
              <div class="club-main-info">
                <div class="club-title-row">
                  <span class="club-name">{{ club.name }}</span>
                  <n-tag
                      v-if="club.id === battleInfo.ownClub.id"
                      size="tiny"
                      type="success"
                      round
                  >我方</n-tag
                  >
                </div>
                <div class="server-tag">
                  {{
                    club.serverName ||
                    (club.serverId ? `${club.serverId}服` : "跨服")
                  }}
                </div>
              </div>
              <div class="club-rank-score">
                <span class="score-val">{{ club.score }}</span>
                <span class="score-unit">本周积分</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 30人当周战功排行榜与防守胜率考核大宽表 -->
        <div class="table-card">
          <div class="table-header-title">
            <div class="header-left">
              <span>我方 30 人当周总战功与防守胜率考核大宽表</span>
              <span class="sub-hint"
              >统计本周累计战功、受击交战次数、防守守住次数与防守胜率</span
              >
            </div>
            <div class="header-right-sort">
              <span class="sort-label">排序维度：</span>
              <n-radio-group v-model:value="weeklySortBy" size="small">
                <n-radio-button value="score">🏆 贡献排名</n-radio-button>
                <n-radio-button value="defWinRate"
                >🛡️ 防守胜率排名</n-radio-button
                >
              </n-radio-group>
            </div>
          </div>
          <n-data-table
              :columns="weeklyRosterColumns"
              :data="sortedWeeklyRoster"
              :row-key="
              (row: any) =>
                'slot_' +
                (row.slot || '') +
                '_' +
                row.id +
                '_' +
                (row.mirror ? 'mirror' : 'real')
            "
              :bordered="false"
              size="small"
              striped
              :scroll-x="1000"
              class="camp-data-table"
          />
        </div>
      </div>

      <!-- ================= 视图 4：详细武将布阵大表（分区精简表格，参照对手列表布局） ================= -->
      <div
          v-else-if="activeViewTab === 'lineupTable'"
          class="members-table-section"
      >
        <!-- 阵容流派统计条 (参考蟠桃园) -->
        <div class="lineup-summary-bar" v-if="lineupStats.length">
          <span class="lineup-stats-label">
            {{ selectedSide === "opponent" ? "敌方" : "我方" }}阵容流派分布：
          </span>
          <n-tag
              v-for="item in lineupStats"
              :key="item.name"
              :color="item.colorProps"
              size="small"
              :bordered="false"
              class="lineup-stats-tag"
          >
            {{ item.name }} ({{ item.count }}人)
          </n-tag>
        </div>

        <!-- 30 人真实布阵：按 1/2/3 区分区，每区独立精简表格 -->
        <div
            v-for="zoneGroup in zoneLineupGroups"
            :key="zoneGroup.zone"
            class="zone-section"
        >
          <div class="zone-header">
            <div class="zone-header-left">
              <span class="zone-title">{{ zoneGroup.label }}</span>
              <span class="zone-range">{{ zoneGroup.range }} 据点</span>
            </div>
            <span class="zone-count">{{ zoneGroup.total }} 人</span>
          </div>
          <n-data-table
              class="camp-data-table lineup-zone-table"
              :columns="lineupColumns"
              :data="zoneGroup.members"
              :bordered="false"
              size="small"
              striped
              :scroll-x="900"
              :row-key="
              (row: any) =>
                'slot_' +
                (row.slot || '') +
                '_' +
                row.id +
                '_' +
                (row.mirror ? 'mirror' : 'real')
            "
          />
        </div>
      </div>
    </div>

    <!-- 空数据展示 -->
    <div v-else class="empty-state">
      <n-empty :description="emptyHint" size="large">
        <template #extra>
          <n-button size="small" type="primary" @click="fetchCampChallengeData">
            点击重新查询
          </n-button>
        </template>
      </n-empty>
    </div>

    <!-- 成员攻防战况流水面板 -->
    <n-modal
        v-model:show="showDuelModal"
        preset="card"
        :title="`成员攻防战况流水 - ${targetPlayer?.name || ''}${
        targetPlayer?.mirror ? '（镜像据点）' : ''
      }`"
        :style="{ width: '740px' }"
        :bordered="false"
        :segmented="{ content: 'soft', footer: 'soft' }"
    >
      <template #header-extra>
        <span v-if="targetPlayer" class="player-id">
          <n-tag
              v-if="targetPlayer.mirror"
              size="small"
              type="warning"
              round
              :bordered="false"
              style="margin-right: 8px;"
          >
            镜像据点
          </n-tag>
          ID: {{ targetPlayer.id }}
        </span>
      </template>

      <div v-if="targetPlayer" class="duel-content">
        <!-- 头部个人概览卡片 -->
        <div class="duel-player-header">
          <n-avatar
              round
              :size="56"
              :src="targetPlayer.headImg || '/icons/xiaoyugan.png'"
          />
          <div class="duel-player-info">
            <h3>
              {{ targetPlayer.name }}
              <n-tag
                  v-if="targetPlayer.mirror"
                  size="small"
                  type="warning"
                  round
                  :bordered="false"
                  style="margin-left: 8px;"
              >
                镜像
              </n-tag>
            </h3>
            <p>
              真实战力: {{ formatPower(targetPlayer.power) }} | 总红淬:
              {{ targetPlayer.redQuench }}
            </p>
            <p>
              玩具: {{ targetPlayer.toyName || "无" }} | 流派:
              {{ targetPlayer.lineupType || "常规" }}
            </p>
          </div>
        </div>

        <div v-if="modalLoading" style="padding: 28px 0; text-align: center">
          <n-spin size="small">
            <template #description>正在拉取对战战报流水...</template>
          </n-spin>
        </div>

        <div v-else class="player-modal-tabs">
          <div class="modal-sub-nav">
            <n-button
                size="small"
                :type="modalTab === 'offense' ? 'primary' : 'default'"
                @click="modalTab = 'offense'"
            >进攻流水</n-button>
            <n-button
                size="small"
                :type="modalTab === 'defense' ? 'primary' : 'default'"
                @click="modalTab = 'defense'"
            >防守流水</n-button>
          </div>
          <!-- 进攻流水（我方主动进攻敌方成员，attackType === 1） -->
          <div v-show="modalTab === 'offense'">
            <div class="battle-records-tab">
              <!-- 进攻统计面板 -->
              <div class="personal-summary-grid">
                <div class="summary-box">
                  <span class="s-label">进攻次数</span>
                  <span class="s-val"
                  >{{ targetPlayerOffenseStats.total }} 次</span
                  >
                </div>
                <div class="summary-box">
                  <span class="s-label">攻击成功</span>
                  <span class="s-val win-text"
                  >{{ targetPlayerOffenseStats.wins }} 场</span
                  >
                </div>
                <div class="summary-box">
                  <span class="s-label">攻击失败</span>
                  <span class="s-val loss-text"
                  >{{ targetPlayerOffenseStats.losses }} 场</span
                  >
                </div>
                <div class="summary-box">
                  <span class="s-label">进攻胜率</span>
                  <span class="s-val highlight-text"
                  >{{ targetPlayerOffenseStats.winRate }}%</span
                  >
                </div>
              </div>

              <!-- 进攻流水列表 -->
              <div
                  class="combat-list-container"
                  v-if="targetPlayerOffenseList.length > 0"
              >
                <div
                    v-for="(combat, cIdx) in targetPlayerOffenseList"
                    :key="'offense-' + cIdx"
                    class="combat-item"
                    :class="combat.winFlag ? 'combat-win' : 'combat-loss'"
                >
                  <div class="combat-left">
                    <n-tag size="tiny" round type="info" class="combat-type-tag"
                    >主动进攻</n-tag
                    >
                    <span class="combat-time">{{
                        formatCombatTime(combat.timestamp)
                      }}</span>
                  </div>
                  <div class="combat-center">
                    <span class="vs-text">{{
                        selectedSide === "opponent"
                            ? "我方进攻成员:"
                            : "进攻目标对手:"
                      }}</span>
                    <n-avatar
                        round
                        :size="24"
                        :src="
                        combat.targetRoleInfo?.headImg || '/icons/xiaoyugan.png'
                      "
                        class="enemy-avatar"
                    />
                    <span class="enemy-name">{{
                        combat.targetRoleInfo?.name || "未知玩家"
                      }}</span>
                    <n-tag
                        size="tiny"
                        :bordered="false"
                        type="info"
                        style="margin-left: 4px"
                        v-if="combat.targetRoleInfo?.legionName"
                    >
                      {{ combat.targetRoleInfo.legionName }}
                    </n-tag>
                    <span
                        class="enemy-power"
                        v-if="combat.targetRoleInfo?.power"
                    >
                      ({{ formatPower(combat.targetRoleInfo?.power) }})
                    </span>
                  </div>
                  <div class="combat-right">
                    <n-tag
                        size="small"
                        :type="combat.winFlag ? 'success' : 'error'"
                        strong
                        round
                    >
                      {{ combat.winFlag ? "攻击成功" : "攻击失败" }}
                    </n-tag>
                  </div>
                </div>
              </div>

              <div v-else class="empty-combat-state">
                <n-empty description="当前日期暂无进攻流水记录" size="small" />
              </div>
            </div>
          </div>

          <!-- 防守流水（敌方主动进攻我方成员，attackType === 0） -->
          <div v-show="modalTab === 'defense'">
            <div class="battle-records-tab">
              <!-- 防守统计面板 -->
              <div class="personal-summary-grid">
                <div class="summary-box">
                  <span class="s-label">遭遇进攻</span>
                  <span class="s-val"
                  >{{ targetPlayerDefenseStats.total }} 次</span
                  >
                </div>
                <div class="summary-box">
                  <span class="s-label">防守成功</span>
                  <span class="s-val win-text"
                  >{{ targetPlayerDefenseStats.wins }} 场</span
                  >
                </div>
                <div class="summary-box">
                  <span class="s-label">防守失败</span>
                  <span class="s-val loss-text"
                  >{{ targetPlayerDefenseStats.losses }} 场</span
                  >
                </div>
                <div class="summary-box">
                  <span class="s-label">防守胜率</span>
                  <span class="s-val highlight-text"
                  >{{ targetPlayerDefenseStats.winRate }}%</span
                  >
                </div>
              </div>

              <!-- 防守流水列表 -->
              <div
                  class="combat-list-container"
                  v-if="targetPlayerDefenseList.length > 0"
              >
                <div
                    v-for="(combat, cIdx) in targetPlayerDefenseList"
                    :key="'defense-' + cIdx"
                    class="combat-item"
                    :class="combat.winFlag ? 'combat-win' : 'combat-loss'"
                >
                  <div class="combat-left">
                    <n-tag
                        size="tiny"
                        round
                        type="warning"
                        class="combat-type-tag"
                    >遭遇防守</n-tag
                    >
                    <span class="combat-time">{{
                        formatCombatTime(combat.timestamp)
                      }}</span>
                  </div>
                  <div class="combat-center">
                    <span class="vs-text">{{
                        selectedSide === "opponent"
                            ? "交战对手:"
                            : "敌方来袭对手:"
                      }}</span>
                    <n-avatar
                        round
                        :size="24"
                        :src="
                        combat.targetRoleInfo?.headImg || '/icons/xiaoyugan.png'
                      "
                        class="enemy-avatar"
                    />
                    <span class="enemy-name">{{
                        combat.targetRoleInfo?.name || "未知玩家"
                      }}</span>
                    <n-tag
                        size="tiny"
                        :bordered="false"
                        type="warning"
                        style="margin-left: 4px"
                        v-if="combat.targetRoleInfo?.legionName"
                    >
                      {{ combat.targetRoleInfo.legionName }}
                    </n-tag>
                    <span
                        class="enemy-power"
                        v-if="combat.targetRoleInfo?.power"
                    >
                      ({{ formatPower(combat.targetRoleInfo?.power) }})
                    </span>
                  </div>
                  <div class="combat-right">
                    <n-tag
                        size="small"
                        :type="combat.winFlag ? 'success' : 'error'"
                        strong
                        round
                    >
                      {{ combat.winFlag ? "防守成功" : "防守失败" }}
                    </n-tag>
                  </div>
                </div>
              </div>

              <div v-else class="empty-combat-state">
                <n-empty description="当前日期暂无防守流水记录" size="small" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview 营地挑战（30人俱乐部排位对决）核心交互与可视化组件
 * 通过 role_gettargetteam 获取成员在营地挑战中真实生效的 1~5 号站位布阵阵容。
 */

import { computed, h, onMounted, ref, watch } from "vue";
import {
  useMessage,
  NTag,
  NAvatar,
  NButton,
  NInputNumber,
  NSelect,
} from "naive-ui";
import {
  RefreshOutline,
  CheckmarkCircleOutline,
  CopyOutline,
  CalendarOutline,
  FlameOutline,
  TrophyOutline,
} from "@vicons/ionicons5";
import html2canvas from "html2canvas";
import { useTokenStore } from "@/stores/tokenStore";
import {
  HERO_DICT,
  HeroFillInfo,
  legacycolor,
  getLineupType,
  LINEUP_RULES,
  formatWeapon,
} from "@/utils/HeroList";
import { getLastSaturday } from "@/utils/clubBattleUtils";
import { PET_DICT, getPetQuality } from "@/utils/PetList";

/**
 * 格式化战力数值为可读的字符串（如 1.23亿、45.6万）
 *
 * @param {number | string | undefined | null} val 战力原始数值
 * @returns {string} 格式化后的战力字符串
 */
const formatPower = (val: number | string | undefined | null) => {
  if (!val) return "0";
  const num = typeof val === "string" ? parseFloat(val) : val;
  if (isNaN(num)) return "0";
  if (num >= 100000000) {
    return (num / 100000000).toFixed(2) + "亿";
  }
  if (num >= 10000) {
    return (num / 10000).toFixed(1) + "万";
  }
  return num.toLocaleString();
};

/* ==========================================================================
 * 通用辅助工具（保持原有逻辑不变的前提下抽取的公共片段）
 * ========================================================================== */

/** 将 Date 格式化为服务器使用的 6 位日期键 yymmdd（例 2026-09-09 -> "260909"） */
const formatDateKey = (dt: Date): string =>
    `${String(dt.getFullYear()).slice(-2)}${String(dt.getMonth() + 1).padStart(
        2,
        "0"
    )}${String(dt.getDate()).padStart(2, "0")}`;

/**
 * 解析周更新期号 phase（如 "260907"）为周期起始日期的年/月/日。
 * @returns {{y:number;m:number;d:number} | null} m 已减 1（Date 构造使用）；不合法时返回 null
 */
const parsePhase = (
    phaseStr: string
): { y: number; m: number; d: number } | null => {
  if (!phaseStr || phaseStr.length !== 6) return null;
  const y = 2000 + parseInt(phaseStr.slice(0, 2), 10);
  const m = parseInt(phaseStr.slice(2, 4), 10) - 1;
  const d = parseInt(phaseStr.slice(4, 6), 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return { y, m, d };
};

/** 依据星期编号计算相对于周一（周期起点）的偏移天数 */
const weekdayToPhaseOffset = (day: number): number =>
    day >= 1 ? day - 1 : day + 6;

/** 将一条战报原始记录映射为统一的流水条目结构（openDuelModal 中 3 处复用） */
const mapRecordToBattle = (
    r: any,
    opts: {
      attackType: 0 | 1;
      /** 已判定的胜利标记（由调用方依据视角传入） */
      winFlag: boolean;
      legionName: string;
    }
) => ({
  attackType: opts.attackType,
  winFlag: opts.winFlag,
  timestamp: r.created,
  difficulty: r.difficulty,
  nodeId: r.nodeId,
  targetRoleInfo: {
    roleId: r.roleId,
    name: r.name,
    legionName: r.legionName || opts.legionName,
    headImg: r.headImg || "/icons/xiaoyugan.png",
    power: r.power,
  },
});

/**
 * 依据真实出刀次数判定出战状态文本与颜色（与表格 render、injectAttackStatsIntoOwnMembers 保持一致）
 */
const getAttackStatus = (
    cnt: number
): { text: string; type: "error" | "warning" | "success" | "info" } => {
  if (!cnt || cnt === 0) return { text: "0/3 未出战", type: "error" };
  if (cnt < 3) return { text: `${cnt}/3 未打满`, type: "warning" };
  if (cnt === 3) return { text: "3/3 已打满", type: "success" };
  return { text: `${cnt}次 (满战)`, type: "info" };
};

/** 从战报列表中统计胜负与胜率（兼容 boolean / 0-1 的 winFlag） */
const calcWinLossStats = (list: any[]) => {
  const wins = list.filter((c) => c.winFlag === true || c.winFlag === 1).length;
  const losses = list.filter(
      (c) => c.winFlag === false || c.winFlag === 0
  ).length;
  const total = list.length;
  const winRate = total ? ((wins / total) * 100).toFixed(1) : "0.0";
  return { wins, losses, total, winRate };
};

/** 构造成员初始对象（fetchCampChallengeData / handleMatchDayChange 复用） */
const buildInitialMember = (
    slotKey: string,
    src: any,
    idx: number,
    legionName: string,
    fallbackNamePrefix: string
) => ({
  slot: Number(slotKey) || idx + 1,
  id: src.roleId,
  name: src.name || `${fallbackNamePrefix}${idx + 1}`,
  headImg: src.headImg || "/icons/xiaoyugan.png",
  power: 0,
  score: src.score || 0,
  defeated: src.defeated || false,
  challengeCnt: src.challengeCnt || 0,
  failCnt: src.failCnt || 0,
  mirror: !!src.mirror,
  heroList: [] as any[],
  lineupType: "常规",
  redQuench: 0,
  legacy: 0,
  toyName: "",
  petId: src.petId || 0,
  legionName,
});

/** 表格列 render 小工具：统一头像/名字/战力/操作按钮的渲染风格 */
const renderAvatarCell = (row: any, size = 34) =>
    h(NAvatar, { round: true, size, src: row.headImg });
const renderNameCell = (row: any, onClick: (row: any) => void) =>
    h(
        "span",
        {
          style: {
            fontWeight: "600",
            color: "#1890ff",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "4px",
          },
          onClick: () => onClick(row),
        },
        [
          row.name,
          row.mirror
              ? h(
                  NTag,
                  { size: "tiny", type: "warning", round: true, bordered: false },
                  { default: () => "镜像" }
              )
              : null,
        ]
    );
const renderPowerCell = (row: any) =>
    h(
        "span",
        { style: { fontWeight: "600", color: "#fa8c16" } },
        formatPower(row.power)
    );
const renderActionCell = (
    row: any,
    onClick: (row: any) => void,
    text = "对战详情"
) =>
    h(
        NButton,
        { size: "tiny", type: "primary", onClick: () => onClick(row) },
        { default: () => text }
    );

const tokenStore = useTokenStore();
const message = useMessage();
const exportDom = ref<HTMLElement | null>(null);

// 界面状态与视图切换
const selectedSide = ref<"own" | "opponent">("own");
const activeViewTab = ref<
    "battleMap" | "todayDetails" | "weekRoster" | "lineupTable"
>("battleMap");
// 视图切换平铺按钮（name 与原 n-tabs 保持一致）
const viewTabs = [
  { name: "battleMap", label: "⚔️ 今日据点沙盘 (击破图表)" },
  { name: "todayDetails", label: "🎯 今日公会对战详细 (催刀督战)" },
  { name: "weekRoster", label: "📊 当周全员战绩 & 排位天梯" },
  { name: "lineupTable", label: "🥋 详细武将布阵大表" },
] as const;
const mapFilter = ref<"all" | "alive" | "defeated">("all");
const mapSort = ref<"slot" | "powerAsc" | "powerDesc">("slot");
const mapSortOptions = [
  { label: "据点序号 (#1 ~ #30)", value: "slot" },
  { label: "战力升序 (挑软柿子)", value: "powerAsc" },
  { label: "战力降序 (核心高战)", value: "powerDesc" },
];

// 今日与当周战绩详表多维排序维度 ('score' 贡献积分 | 'attackWinRate' 出手胜率 | 'defWinRate' 防守胜率)
const todaySortBy = ref<"score" | "attackWinRate" | "defWinRate">("score");
const weeklySortBy = ref<"score" | "attackWinRate" | "defWinRate">("score");

const groupRankData = ref<any[]>([]);
const loading = ref(false);
const exporting = ref(false);
const progressText = ref("0/0");

// 比赛日与对手公会映射
const matchDayList = ref<
    {
      day: number;
      label: string;
      name: string;
      legionId: number;
      power: number;
      viewId?: number;
      dayScore?: number;
      defenders: Record<string, any>;
      logo?: string;
    }[]
>([]);
const selectedMatchDay = ref<number>(2);
const rawClubData = ref<any>(null);
const rawSiegeData = ref<any>(null);
const cachedAttackRecords = ref<any[]>([]);

// 防竞态标识（比赛日数据一律实时拉取接口，不做本地缓存）
let currentFetchToken = 0;

// 对战数据与公会概览
const battleInfo = ref<any>(null);
const ownMembers = ref<any[]>([]);
const opponentMembers = ref<any[]>([]);
const rankText = ref("营地挑战排位赛");
const emptyHint = ref("暂无营地挑战对阵数据");

// 对战详情模态框与状态
const showDuelModal = ref(false);
const targetPlayer = ref<any>(null);
const modalLoading = ref(false);
/** 战报弹窗内进攻/防守流水切换（原 n-tabs，现为平铺按钮） */
const modalTab = ref<"offense" | "defense">("offense");
const playerAttackRecords = ref<any[]>([]);
const playerDefenseRecords = ref<any[]>([]);

// 双方公会今日总体出手战报与胜率统计
const todayCombatStats = ref({
  loaded: false,
  ourClub: {
    name: "我方俱乐部",
    totalAttacks: 0,
    wins: 0,
    losses: 0,
    winRate: "0.0",
    defTotal: 0,
    defWins: 0,
    defLosses: 0,
    defWinRate: "0.0",
  },
  oppClub: {
    name: "匹配俱乐部",
    totalAttacks: 0,
    wins: 0,
    losses: 0,
    winRate: "0.0",
    defTotal: 0,
    defWins: 0,
    defLosses: 0,
    defWinRate: "0.0",
  },
});

// 全员出刀进攻战报映射 (roleId -> 统计及主动出刀流水列表)
const memberAttackStatsMap = ref<
    Map<
        number,
        {
          roleId: number;
          name: string;
          attackCnt: number;
          winCnt: number;
          lossCnt: number;
          attacks: any[];
        }
    >
>(new Map());

// 全员防守战报映射 (复合键 `${roleId}_${isMirror}` -> 遭遇敌方攻击流水列表)
const memberDefenseRecordsMap = ref<Map<string, any[]>>(new Map());

// 当周防守统计映射 (复合键 `${roleId}_${isMirror}` -> 防守统计对象)
const weeklyDefenseStatsMap = ref<Map<string, any>>(new Map());

/** 构造防守/周统计复合键，隔离本体与镜像流水 */
const buildMirrorKey = (roleId: number | string, isMirror: boolean): string =>
    `${Number(roleId)}_${!!isMirror}`;

/**
 * 进攻流水（我方主动进攻敌方成员，attackType === 1）
 */
const targetPlayerOffenseList = computed(() => playerAttackRecords.value);

/**
 * 进攻流水胜负统计（胜场/败场/总数/胜率）
 */
const targetPlayerOffenseStats = computed(() =>
    calcWinLossStats(targetPlayerOffenseList.value)
);

/**
 * 防守流水（敌方主动进攻我方成员，attackType === 0）
 */
const targetPlayerDefenseList = computed(() => playerDefenseRecords.value);

/**
 * 防守流水胜负统计（防守成功/失败/总数/胜率）
 */
const targetPlayerDefenseStats = computed(() =>
    calcWinLossStats(targetPlayerDefenseList.value)
);

/**
 * 格式化战斗记录时间
 *
 * @param {number} timestamp 秒级或毫秒级时间戳
 * @returns {string} 格式化时间字符串 MM-DD HH:mm:ss
 */
const formatCombatTime = (timestamp: number | undefined | null) => {
  if (!timestamp) return "—";
  const ms = timestamp > 10000000000 ? timestamp : timestamp * 1000;
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
      d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

// 当前成员列表（根据单选框切换敌方/我方）
const currentMemberList = computed(() => {
  return selectedSide.value === "opponent"
      ? opponentMembers.value
      : ownMembers.value;
});

// 日程判断：当前星期几是否在营地挑战日程列表中
const isMatchDay = computed(() => {
  const day = new Date().getDay();
  return matchDayList.value.some((d) => d.day === day);
});

const scheduleText = computed(() => {
  const day = new Date().getDay();
  const dayNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  const currentDayName = dayNames[day];
  if (isMatchDay.value) {
    return `今日${currentDayName}（排位比赛日）`;
  }
  const matchDaysDesc = matchDayList.value.map((d) => d.label).join("、");
  return `今日${currentDayName}（非排位日${
      matchDaysDesc ? `，开放日：${matchDaysDesc}` : ""
  }）`;
});

// 阵容流派统计聚合
const lineupStats = computed(() => {
  const counts: Record<string, number> = {};
  for (const m of currentMemberList.value) {
    const type = m.lineupType || "其他阵容";
    counts[type] = (counts[type] || 0) + 1;
  }

  return Object.entries(counts)
      .map(([name, count]) => {
        const rule = LINEUP_RULES.find((r) => r.name === name);
        return {
          name,
          count,
          colorProps: rule?.colorProps || { color: "#e8e8e8", textColor: "#444" },
        };
      })
      .sort((a, b) => b.count - a.count);
});

/**
 * 营地挑战周更新与双维度（当周+当天）对战统计数据
 */
const weeklyStats = computed(() => {
  const club = rawClubData.value || {};
  const siege = rawSiegeData.value || {};
  const phaseStr = String(club.phase || "");

  // 解析周更新周期 (如 "260907" -> 2026/09/07 ~ 2026/09/13)
  let cycleRange = "周更新周期";
  const phaseDates: string[] = [];
  const phase = parsePhase(phaseStr);
  if (phase) {
    const { y, m, d } = phase;
    const monDate = new Date(y, m, d);
    const sunDate = new Date(y, m, d + 6);
    const fmt = (dt: Date) =>
        `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(
            2,
            "0"
        )}/${String(dt.getDate()).padStart(2, "0")}`;
    cycleRange = `${fmt(monDate)} ~ ${fmt(sunDate)}`;

    // 动态提取本周已排定的对战日期（按 oppoMap 实际包含的各比赛日偏移推算）
    for (const item of matchDayList.value) {
      const matchDt = new Date(y, m, d + weekdayToPhaseOffset(item.day));
      phaseDates.push(formatDateKey(matchDt));
    }
  }

  const dan = club.dan || 0;
  const lastDan = club.lastDan || 0;
  const danDiff = dan - lastDan;
  const danDiffText =
      danDiff > 0 ? ` ↑+${danDiff}` : danDiff < 0 ? ` ↓${danDiff}` : " (持平)";
  const danText = `${dan}段 (上周${lastDan}段${danDiffText})`;

  const weekScore = club.weekScore || 0;
  const dayScore = club.dayScore || 0;

  // 个人本周战功：取 club.members 中自己 roleId 对应条目的 score（周累计值，Σmembers.score === club.weekScore 已实测证实）；
  // siege.score 是另一套口径（实测 siege.score=89 而成员条目 score=28），不能作为本周战功
  let personalScore = siege.score || 0;
  for (const m of Object.values(club.members || {}) as any[]) {
    if (Number(m.roleId) === Number(siege.roleId)) {
      personalScore = m.score || 0;
      break;
    }
  }

  // 个人本周统计 (从 siege.attackMap 中统计)
  const attackMap = siege.attackMap || {};
  let weekAttackCnt = 0;
  let weekWinCnt = 0;
  const targetKeys =
      phaseDates.length > 0 ? phaseDates : Object.keys(attackMap);
  for (const k of targetKeys) {
    if (attackMap[k]) {
      weekAttackCnt += attackMap[k].attackCnt || 0;
      weekWinCnt += attackMap[k].aSuccessCnt || 0;
    }
  }
  const weekWinRate =
      weekAttackCnt > 0 ? ((weekWinCnt / weekAttackCnt) * 100).toFixed(1) : "0.0";

  // 个人今日统计
  const todayKey = formatDateKey(new Date());
  const todayData = attackMap[todayKey] || {};
  const todayAttackCnt = todayData.attackCnt || 0;
  const todayWinCnt = todayData.aSuccessCnt || 0;
  const todayWinRate =
      todayAttackCnt > 0
          ? ((todayWinCnt / todayAttackCnt) * 100).toFixed(1)
          : "0.0";

  // 当前选中对手公会信息与防守击破进度
  const currentOppo =
      matchDayList.value.find((d) => d.day === selectedMatchDay.value) ||
      matchDayList.value[0] ||
      {};
  const oppDefenders = Object.values(currentOppo.defenders || {}) as any[];
  const totalDefenders =
      oppDefenders.length || opponentMembers.value.length || 30;
  const defeatedCount = oppDefenders.filter((d) => d.defeated).length;
  const defeatedRate =
      totalDefenders > 0
          ? ((defeatedCount / totalDefenders) * 100).toFixed(1)
          : "0.0";

  return {
    phase: phaseStr,
    cycleRange,
    dan,
    lastDan,
    danText,
    weekScore,
    dayScore,
    personalScore,
    personalLevel: siege.level || 1,
    weekAttackCnt,
    weekWinCnt,
    weekWinRate,
    todayAttackCnt,
    todayWinCnt,
    todayWinRate,
    todayOpponentName: currentOppo.name || "匹配对战俱乐部",
    totalDefenders,
    defeatedCount,
    defeatedRate,
  };
});

// 视图切换与沙盘据点筛选
const displayMapList = computed(() => {
  let list = [...currentMemberList.value];
  if (mapFilter.value === "alive") {
    list = list.filter((m) => !m.defeated);
  } else if (mapFilter.value === "defeated") {
    list = list.filter((m) => m.defeated);
  }

  if (mapSort.value === "powerAsc") {
    list.sort((a, b) => (a.power || 0) - (b.power || 0));
  } else if (mapSort.value === "powerDesc") {
    list.sort((a, b) => (b.power || 0) - (a.power || 0));
  } else {
    list.sort((a, b) => (a.slot || 0) - (b.slot || 0));
  }
  return list;
});

const mapStats = computed(() => {
  const total = currentMemberList.value.length || 30;
  const defeatedCount = currentMemberList.value.filter(
      (m) => m.defeated
  ).length;
  const aliveCount = Math.max(0, total - defeatedCount);
  const defeatedRate =
      total > 0 ? ((defeatedCount / total) * 100).toFixed(1) : "0.0";
  return { total, defeatedCount, aliveCount, defeatedRate };
});

// 据点沙盘分区：按 slot 计算 zone = floor((slot-1)/10)+1，每区统计坚守/击破与击破率
const zoneMapGroups = computed(() => {
  const zoneMap = new Map<number, any[]>();
  for (const m of displayMapList.value) {
    const zone = Math.floor(((m.slot || 1) - 1) / 10) + 1;
    if (!zoneMap.has(zone)) zoneMap.set(zone, []);
    zoneMap.get(zone)!.push(m);
  }
  return [...zoneMap.keys()]
      .sort((a, b) => a - b)
      .map((zone) => {
        const members = zoneMap.get(zone)!;
        const defeatedCount = members.filter((m) => m.defeated).length;
        const total = members.length;
        const defeatedRate =
            total > 0 ? Number(((defeatedCount / total) * 100).toFixed(1)) : 0;
        return {
          zone,
          label: `${zone}区`,
          range: `#${(zone - 1) * 10 + 1} ~ #${zone * 10}`,
          members,
          total,
          defeatedCount,
          aliveCount: total - defeatedCount,
          defeatedRate,
        };
      });
});

// 我方防守状态统计
const ownDefendDefeatedCount = computed(
    () => ownMembers.value.filter((m) => m.defeated).length
);
const ownDefendAliveCount = computed(() =>
    Math.max(0, ownMembers.value.length - ownDefendDefeatedCount.value)
);

// 敌方防守状态统计
const oppDefendDefeatedCount = computed(
    () => opponentMembers.value.filter((m) => m.defeated).length
);
const oppDefendAliveCount = computed(() =>
    Math.max(0, opponentMembers.value.length - oppDefendDefeatedCount.value)
);

// 敌方今日得分
const currentOppoDayScore = computed(() => {
  const oppo = matchDayList.value.find((d) => d.day === selectedMatchDay.value);
  return oppo?.dayScore || 0;
});

// 督战催刀统计（按真实出刀 0/3次未动刀 与 1~2/3次未打满 精确统计）
const attendanceStats = computed(() => {
  const members = ownMembers.value;
  const total = members.length || 30;

  // 1. 完全未动刀 (真实出刀 0 次，不论得分如何，必须催刀)
  //    镜像据点为系统填充的虚拟防守据点，本身无主动出战行为，不纳入催刀
  const unattacked = members.filter(
      (m: any) => !m.mirror && (m.realAttackCnt || 0) === 0
  );
  // 2. 未打满 (真实出刀 1~2 次，仍有剩余免费挑战机会，不论打输打赢)
  const incomplete = members.filter(
      (m: any) =>
          !m.mirror && (m.realAttackCnt || 0) > 0 && (m.realAttackCnt || 0) < 3
  );
  // 3. 已打满 / 战意高昂 (出战 >= 3 次，打满免费机会或买刀，即使打输也是打满)
  const completed = members.filter(
      (m: any) => !m.mirror && (m.realAttackCnt || 0) >= 3
  );

  const completedCount = completed.length;
  const completedRate =
      total > 0 ? ((completedCount / total) * 100).toFixed(1) : "0.0";

  return {
    total,
    unattackedCount: unattacked.length,
    incompleteCount: incomplete.length,
    completedCount,
    completedRate,
    unattacked,
    incomplete,
    completed,
  };
});

// 通用剪贴板复制工具
const copyToClipboard = (text: string, successMsg: string) => {
  if (navigator?.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      message.success(successMsg);
    });
  } else {
    const input = document.createElement("textarea");
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    document.body.removeChild(input);
    message.success(successMsg);
  }
};

// 一键复制未动刀名单 (0/3次)
const copyUnattackedList = () => {
  const unattacked = attendanceStats.value.unattacked;
  if (!unattacked.length) {
    message.success("太棒了！我方全员今日均已出战动刀！");
    return;
  }
  const names = unattacked.map((m: any) => m.name).join("、");
  const text = `【营地挑战今日催刀提醒（0刀未动）】\n截至目前，我方 0 刀未动成员（共${unattacked.length}人）：\n${names}\n请以上成员尽快上线使用免费挑战次数，为俱乐部争夺排位积分！`;
  copyToClipboard(
      text,
      `未动刀催刀名单已复制到剪贴板（共${unattacked.length}人）！`
  );
};

// 一键复制未打满补刀名单 (1~2/3次)
const copyIncompleteList = () => {
  const incomplete = attendanceStats.value.incomplete;
  if (!incomplete.length) {
    message.success("太棒了！我方出战成员均已打满 3 刀！");
    return;
  }
  const details = incomplete
      .map(
          (m: any) =>
              `${m.name}(已出战${m.realAttackCnt || 0}/3次，剩${
                  3 - (m.realAttackCnt || 0)
              }次)`
      )
      .join("、");
  const text = `【营地挑战今日补刀提醒（未打满 3 刀）】\n截至目前，我方未打满免费次数成员（共${incomplete.length}人）：\n${details}\n请以上成员及时上线补满挑战次数，助力俱乐部积分登顶！`;
  copyToClipboard(
      text,
      `未打满补刀名单已复制到剪贴板（共${incomplete.length}人）！`
  );
};

// 我方 30 人当周战功排行榜与防守胜率考核基础数据
// 注意：镜像据点作为独立实体，其周防守统计走 ${roleId}_${isMirror} 复合键，
// 与本体分槽独立讨论，不做本体与镜像的数据混用。
const weeklyRosterRanked = computed(() => {
  const members = [...ownMembers.value];
  return members.map((m) => {
    const w = weeklyDefenseStatsMap.value.get(
        buildMirrorKey(m.id, !!m.mirror)
    );
    return {
      ...m,
      challengeCnt: w ? w.challengeCnt : 0,
      defWins: w ? w.defWins : 0,
      defLosses: w ? w.defLosses : 0,
      defWinRate: w ? w.defWinRate : "—",
      defWinRateNum: w ? w.defWinRateNum : -1,
    };
  });
});

/**
 * 战绩表多维排序比较器工厂（今日/当周两表共用）
 *
 * @param {"score"|"attackWinRate"|"defWinRate"} sortBy 排序维度
 * @param {"score"|"todayScore"} scoreKey 贡献分字段：今日表用 todayScore（当日战功），当周表用 score（周累计）
 * @returns {(a: any, b: any) => number} 比较器
 */
const createRosterComparator =
    (
        sortBy: "score" | "attackWinRate" | "defWinRate",
        scoreKey: "score" | "todayScore" = "score"
    ) =>
        (a: any, b: any): number => {
          if (sortBy === "score") {
            return (
                (b[scoreKey] || 0) - (a[scoreKey] || 0) ||
                (b.power || 0) - (a.power || 0)
            );
          }
          if (sortBy === "attackWinRate") {
            // 优先：出过刀(realAttackCnt > 0)排在前面，0刀未出战排在后面
            const hasAtkA = (a.realAttackCnt || 0) > 0;
            const hasAtkB = (b.realAttackCnt || 0) > 0;
            if (hasAtkA && !hasAtkB) return -1;
            if (!hasAtkA && hasAtkB) return 1;
            if (!hasAtkA && !hasAtkB) return (b.power || 0) - (a.power || 0);

            // 出手胜率从大到小 (attackWins / realAttackCnt)
            const diffRate = (b.attackWinRateNum ?? -1) - (a.attackWinRateNum ?? -1);
            if (Math.abs(diffRate) > 0.001) return diffRate;

            // 胜率相同，出刀多的排前面
            const diffCnt = (b.realAttackCnt || 0) - (a.realAttackCnt || 0);
            if (diffCnt !== 0) return diffCnt;

            return (
                (b[scoreKey] || 0) - (a[scoreKey] || 0) ||
                (b.power || 0) - (a.power || 0)
            );
          }
          // defWinRate：优先遭遇过挑战(challengeCnt > 0)的排前面
          const hasDefA = (a.challengeCnt || 0) > 0;
          const hasDefB = (b.challengeCnt || 0) > 0;
          if (hasDefA && !hasDefB) return -1;
          if (!hasDefA && hasDefB) return 1;
          if (!hasDefA && !hasDefB) return (b.power || 0) - (a.power || 0);

          // 防守胜率从大到小 (守住次数defWins / challengeCnt)
          const diffRate = (b.defWinRateNum ?? -1) - (a.defWinRateNum ?? -1);
          if (Math.abs(diffRate) > 0.001) return diffRate;

          // 防守胜率相同，遭遇挑战次数多的排前面（经受更多进攻考验）
          const diffCnt = (b.challengeCnt || 0) - (a.challengeCnt || 0);
          if (diffCnt !== 0) return diffCnt;

          return (b.power || 0) - (a.power || 0);
        };

const sortedTodayMembers = computed(() => {
  const list = [...ownMembers.value];
  list.sort(createRosterComparator(todaySortBy.value, "todayScore"));
  return list.map((item, idx) => ({
    ...item,
    rankIndex: idx + 1,
  }));
});

/**
 * 当周全员战绩多维动态排序数据 (支持 贡献排名 | 出手胜率排名 | 防守胜率排名)
 */
const sortedWeeklyRoster = computed(() => {
  const list = [...weeklyRosterRanked.value];
  list.sort(createRosterComparator(weeklySortBy.value));
  return list.map((item, idx) => ({
    ...item,
    currentRank: idx + 1,
  }));
});

// 今日公会成员战报表格列
const todayTableColumns = [
  {
    title: "序号",
    key: "rankIndex",
    width: 60,
    align: "center",
    render: (row: any, index: number) => row.rankIndex || index + 1,
  },
  {
    title: "防守据点",
    key: "slot",
    width: 90,
    align: "center",
    render: (row: any) =>
        h(
            NTag,
            { size: "small", type: "info", round: true, bordered: false },
            { default: () => `#${row.slot || 1} 据点` }
        ),
  },
  {
    title: "头像",
    key: "headImg",
    width: 60,
    align: "center",
    render: (row: any) => renderAvatarCell(row),
  },
  {
    title: "角色名称",
    key: "name",
    width: 140,
    align: "center",
    render: (row: any) => renderNameCell(row, openDuelModal),
  },
  {
    title: "真实战力",
    key: "power",
    width: 100,
    align: "center",
    render: (row: any) => renderPowerCell(row),
  },
  {
    title: "今日战功贡献",
    key: "todayScore",
    width: 110,
    align: "center",
    render: (row: any) =>
        h(
            "span",
            {
              style: {
                fontWeight: "700",
                color: row.todayScore > 0 ? "#10b981" : "#94a3b8",
                fontSize: "14px",
              },
            },
            row.todayScore > 0 ? `+${row.todayScore}分` : "0分"
        ),
  },
  {
    title: "据点防守态势",
    key: "defeated",
    width: 110,
    align: "center",
    render: (row: any) =>
        row.defeated
            ? h(
                NTag,
                { size: "small", type: "error", round: true },
                { default: () => "💥 已被攻破" }
            )
            : h(
                NTag,
                { size: "small", type: "success", round: true },
                { default: () => "🛡️ 坚守中" }
            ),
  },
  {
    title: "防守交战记录",
    key: "challengeCnt",
    width: 170,
    align: "center",
    render: (row: any) =>
        h(
            "span",
            { style: { fontSize: "12px", color: "#64748b" } },
            `遭遇 ${row.challengeCnt || 0} 次 / 守住 ${row.defWins || 0} 次 (胜率 ${
                row.defWinRate || "—"
            })`
        ),
  },
  {
    title: "今日出刀状态",
    key: "participation",
    width: 120,
    align: "center",
    render: (row: any) => {
      if (row.mirror) {
        return h(
            NTag,
            { size: "small", type: "warning", bordered: false },
            { default: () => "镜像据点" }
        );
      }
      const status = getAttackStatus(row.realAttackCnt);
      return h(
          NTag,
          { size: "small", type: status.type, bordered: false },
          { default: () => status.text }
      );
    },
  },
  {
    title: "今日出刀实绩",
    key: "realAttackRecord",
    width: 140,
    align: "center",
    render: (row: any) => {
      if (row.mirror) {
        return h(
            "span",
            { style: { color: "#94a3b8", fontSize: "12px" } },
            "镜像无出战"
        );
      }
      if ((row.realAttackCnt || 0) > 0) {
        return h(
            "span",
            {
              style: {
                fontSize: "12px",
                fontWeight: "600",
                color: "#10b981",
              },
            },
            `${row.attackWins || 0}胜 / ${row.attackLosses || 0}负 (胜率 ${
                row.attackWinRate || "—"
            })`
        );
      }
      return h(
          "span",
          { style: { color: "#94a3b8", fontSize: "12px" } },
          "0刀"
      );
    },
  },
  {
    title: "操作",
    key: "action",
    width: 90,
    align: "center",
    render: (row: any) => renderActionCell(row, openDuelModal, "战报流水"),
  },
];

// 当周全员战功与胜率大宽表列
const weeklyRosterColumns = [
  {
    title: "当周排名",
    key: "rank",
    width: 80,
    align: "center",
    render: (row: any, index: number) => {
      const rank = row.currentRank || index + 1;
      const type =
          rank === 1
              ? "warning"
              : rank === 2
                  ? "info"
                  : rank === 3
                      ? "success"
                      : "default";
      return h(
          NTag,
          { size: "small", type, round: true },
          { default: () => `第 ${rank} 名` }
      );
    },
  },
  {
    title: "防守据点",
    key: "slot",
    width: 90,
    align: "center",
    render: (row: any) =>
        h(
            "span",
            { style: { color: "#64748b", fontWeight: "600" } },
            `#${row.slot || 1} 据点`
        ),
  },
  {
    title: "头像",
    key: "headImg",
    width: 60,
    align: "center",
    render: (row: any) => renderAvatarCell(row),
  },
  {
    title: "成员姓名",
    key: "name",
    width: 140,
    align: "center",
    render: (row: any) => renderNameCell(row, openDuelModal),
  },
  {
    title: "真实战力",
    key: "power",
    width: 110,
    align: "center",
    render: (row: any) => renderPowerCell(row),
  },
  {
    title: "红淬",
    key: "redQuench",
    width: 70,
    align: "center",
    render: (row: any) =>
        h(
            "span",
            { style: { color: "#ff4d4f", fontWeight: "700" } },
            row.redQuench || 0
        ),
  },
  {
    title: "当周总战功",
    key: "score",
    width: 110,
    align: "center",
    sorter: (a: any, b: any) => (a.score || 0) - (b.score || 0),
    render: (row: any) =>
        h(
            "span",
            {
              style: {
                fontWeight: "700",
                color: "#6366f1",
                fontSize: "14px",
              },
            },
            `${row.score || 0}分`
        ),
  },
  {
    title: "本周遭遇挑战",
    key: "challengeCnt",
    width: 90,
    align: "center",
    render: (row: any) => h("span", `${row.challengeCnt || 0}次`),
  },
  {
    title: "本周防守守住",
    key: "defWins",
    width: 90,
    align: "center",
    render: (row: any) =>
        h(
            "span",
            { style: { color: "#10b981", fontWeight: "600" } },
            `${row.defWins || 0}次`
        ),
  },
  {
    title: "本周防守胜率",
    key: "defWinRate",
    width: 100,
    align: "center",
    sorter: (a: any, b: any) =>
        (a.defWinRateNum ?? -1) - (b.defWinRateNum ?? -1),
    render: (row: any) =>
        h(
            "span",
            {
              style: {
                fontWeight: "700",
                color: parseFloat(row.defWinRate) >= 50 ? "#10b981" : "#f59e0b",
              },
            },
            row.defWinRate
        ),
  },
  {
    title: "操作",
    key: "action",
    width: 90,
    align: "center",
    render: (row: any) => renderActionCell(row, openDuelModal),
  },
];

/**
 * 解析并拉取单名成员的真实营地挑战布阵阵容
 *
 * @param {string} tokenId 当前账号 Token ID
 * @param {number} roleId 目标成员 Role ID
 * @param {Object} [baseInfo={}] 目标成员基础信息
 * @returns {Promise<Object>} 包含 1~5 号站位武将真实数据的成员对象
 */
const fetchMemberRealLineup = async (
    tokenId: string,
    roleId: number,
    baseInfo: any = {}
) => {
  try {
    // 1. 优先调用 club_gettargetteam 获取营地挑战专属布阵阵容 (0..4 站位)
    let targetTeamRes: any = null;
    try {
      targetTeamRes = await tokenStore.sendMessageWithPromise(
          tokenId,
          "club_gettargetteam",
          { targetId: roleId, targetIsMirror: !!baseInfo?.mirror },
          4000
      );
    } catch (e) {
      targetTeamRes = await tokenStore.sendMessageWithPromise(
          tokenId,
          "role_gettargetteam",
          { targetId: roleId, targetIsMirror: !!baseInfo?.mirror },
          4000
      );
    }

    const roleBattleTeam = targetTeamRes?.roleBattleTeam;
    const teamInfo = targetTeamRes?.teamInfo;
    const role = roleBattleTeam?.role || teamInfo;
    const battleTeam = roleBattleTeam?.battleTeam || teamInfo?.team;

    let totalRedCount = 0;
    const heroesInTeam: any[] = [];

    if (battleTeam) {
      const slotKeys = Object.keys(battleTeam).sort(
          (a, b) => Number(a) - Number(b)
      );
      for (const slotKey of slotKeys) {
        const slotData = battleTeam[slotKey];
        const heroId = slotData.heroId || slotData.id;
        const heroRed = slotData.redQuenchCnt || 0;
        totalRedCount += heroRed;

        heroesInTeam.push({
          slotIndex: Number(slotKey) + 1,
          slotName:
              Number(slotKey) < 2
                  ? `前排${Number(slotKey) + 1}号位`
                  : `后排${Number(slotKey) + 1}号位`,
          heroId,
          heroName: HERO_DICT[heroId]?.name || `武将${heroId}`,
          level: slotData.level || 6000,
          star: slotData.star || 30,
          attack: slotData.attack || 0,
          curHp: slotData.hp || slotData.curHp || 0,
          skin: slotData.useSkin || slotData.skin || 0,
          red: heroRed,
          battleTeamSlot: Number(slotKey),
        });
      }
    }

    const totalPower = role?.power || baseInfo?.power || 0;

    return {
      slot: baseInfo?.slot || 1,
      id: roleId,
      name: role?.name || baseInfo?.name || `成员${roleId}`,
      headImg: role?.headImg || baseInfo?.headImg || "/icons/xiaoyugan.png",
      power: totalPower,
      legacy: baseInfo?.legacy || 0,
      redQuench: totalRedCount,
      toyName:
          formatWeapon(
              role?.weaponId || role?.lordWeaponId || baseInfo?.toyName
          ) || "",
      petId: role?.petId || baseInfo?.petId || 0,
      legionName: role?.legionName || baseInfo?.legionName || "",
      heroList: heroesInTeam,
      lineupType: getLineupType(heroesInTeam),
      score: baseInfo?.score || 0,
      defeated: baseInfo?.defeated || false,
      challengeCnt: baseInfo?.challengeCnt || 0,
      failCnt: baseInfo?.failCnt || 0,
      mirror: !!baseInfo?.mirror,
    };
  } catch (e: any) {
    return {
      slot: baseInfo?.slot || 1,
      id: roleId,
      name: baseInfo?.name || `成员${roleId}`,
      headImg: baseInfo?.headImg || "/icons/xiaoyugan.png",
      power: baseInfo?.power || 0,
      legacy: 0,
      redQuench: 0,
      toyName: "",
      petId: baseInfo?.petId || 0,
      heroList: [],
      lineupType: "未知",
      score: baseInfo?.score || 0,
      defeated: baseInfo?.defeated || false,
      challengeCnt: baseInfo?.challengeCnt || 0,
      failCnt: baseInfo?.failCnt || 0,
      mirror: !!baseInfo?.mirror,
    };
  }
};

/**
 * 分块并发加载成员阵容
 *
 * @param {string} tokenId 当前账号 Token ID
 * @param {Array<{ id: number; base: any }>} items 成员 ID 与基础属性列表
 * @param {number} [chunkSize=5] 分批大小
 * @returns {Promise<Array<Object>>} 已解析的成员列表
 */
const fetchMembersInChunks = async (
    tokenId: string,
    items: { id: number; base: any }[],
    chunkSize = 5
) => {
  const results: any[] = [];
  const total = items.length;
  for (let i = 0; i < total; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    progressText.value = `${Math.min(i + chunkSize, total)}/${total}`;
    const chunkResults = await Promise.all(
        chunk.map((it) => fetchMemberRealLineup(tokenId, it.id, it.base))
    );
    results.push(...chunkResults);
  }
  return results;
};

/**
 * 获取营地挑战完整对战与阵容数据
 */
const fetchCampChallengeData = async () => {
  if (!tokenStore.selectedToken) {
    message.warning("请先在上方选择一个已连接账号");
    return;
  }
  const tokenId = tokenStore.selectedToken.id;
  loading.value = true;
  emptyHint.value = "正在加载营地对阵信息...";

  try {
    // 1. 查询当前我方公会基础信息
    const ownClubRes: any = await tokenStore.sendMessageWithPromise(
        tokenId,
        "legion_getinfo",
        {},
        5000
    );
    const ownClubData =
        ownClubRes?.info || ownClubRes?.legionData || ownClubRes || {};
    const ownLegionId = ownClubData.id;

    // 2. 调用 club_getinfo 获取营地挑战全量活动数据
    const clubInfoRes: any = await tokenStore.sendMessageWithPromise(
        tokenId,
        "club_getinfo",
        {},
        8000
    );
    const clubData = clubInfoRes?.club || {};
    rawClubData.value = clubData;
    rawSiegeData.value = clubInfoRes?.siege || {};

    // 3. 动态解析比赛日列表（从接口 oppoMap 提取所有匹配的对手公会）
    const dayNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    const days: any[] = [];
    if (clubData.oppoMap) {
      for (const [dayKey, oppo] of Object.entries(clubData.oppoMap) as [
        string,
        any
      ][]) {
        const dayNum = Number(dayKey);
        days.push({
          day: dayNum,
          label: dayNames[dayNum] || `周${dayKey}`,
          name: oppo.name || `俱乐部${oppo.legionId}`,
          legionId: oppo.legionId,
          power: oppo.power || 0,
          viewId: oppo.viewId,
          dayScore: oppo.dayScore || 0,
          defenders: oppo.defenders || {},
          logo: oppo.logo || "/icons/xiaoyugan.png",
        });
      }
    }
    days.sort((a, b) => a.day - b.day);
    matchDayList.value = days;

    // 确定当前选中的对战日（默认匹配今日星期几，不在列表中则选第一个）
    const currentDay = new Date().getDay();
    if (days.some((d) => d.day === currentDay)) {
      selectedMatchDay.value = currentDay;
    } else if (
        days.length > 0 &&
        !days.some((d) => d.day === selectedMatchDay.value)
    ) {
      selectedMatchDay.value = days[0].day;
    }

    // 4. 获取当前选定比赛日的对手俱乐部
    const currentOppo =
        days.find((d) => d.day === selectedMatchDay.value) || days[0] || {};
    const displayOppName = currentOppo.name || "匹配对战俱乐部";

    // 5. 设置双方公会对决 VS 看板
    battleInfo.value = {
      ownClub: {
        id: clubData.legionId || ownLegionId || "0",
        name: ownClubData.name || "我方俱乐部",
        serverId: ownClubData.serverId || "",
        logo: ownClubData.logo || "/icons/xiaoyugan.png",
        quenchNum: 0,
        power: clubData.power || ownClubData.power || 0,
        announcement:
            ownClubData.announcement || ownClubData.manifesto || "暂无公会公告",
      },
      opponentClub: {
        id: currentOppo.legionId || "未知",
        name: displayOppName,
        serverId: currentOppo.viewId ? `${currentOppo.viewId}` : "跨服",
        logo: currentOppo.logo || "/icons/xiaoyugan.png",
        quenchNum: 0,
        power: currentOppo.power || 0,
        announcement: "营地挑战匹配对战俱乐部",
      },
    };

    // 6. 构建敌我双方 30 名成员基础列表 (保留 slot 据点编号、镜像标记与受击数据)
    const oppDefendersEntries = Object.entries(currentOppo.defenders || {}) as [
      string,
      any
    ][];
    opponentMembers.value = oppDefendersEntries.map(
        ([slotKey, d]: [string, any], idx: number) =>
            buildInitialMember(slotKey, d, idx, displayOppName, "对手成员")
    );

    const ownMembersEntries = Object.entries(clubData.members || {}) as [
      string,
      any
    ][];
    const ownClubName = ownClubData.name || "我方俱乐部";
    ownMembers.value = ownMembersEntries.map(
        ([slotKey, m]: [string, any], idx: number) =>
            buildInitialMember(slotKey, m, idx, ownClubName, "我方成员")
    );

    selectedSide.value = "own";
    rankText.value = `营地挑战对决 · VS ${displayOppName}`;

    // 7. 分批并发拉取真实布阵
    if (opponentMembers.value.length > 0) {
      const oppDetailed = await fetchMembersInChunks(
          tokenId,
          opponentMembers.value.map((o) => ({ id: o.id, base: o }))
      );
      opponentMembers.value = oppDetailed;
      const totalOppRed = oppDetailed.reduce(
          (s, m) => s + (m.redQuench || 0),
          0
      );
      const totalOppPower = oppDetailed.reduce((s, m) => s + (m.power || 0), 0);
      battleInfo.value.opponentClub.quenchNum = totalOppRed;
      if (totalOppPower > 0) {
        battleInfo.value.opponentClub.power = totalOppPower;
      }
    }

    if (ownMembers.value.length > 0) {
      const ownDetailed = await fetchMembersInChunks(
          tokenId,
          ownMembers.value.map((o) => ({ id: o.id, base: o }))
      );
      ownMembers.value = ownDetailed;
      const totalOwnRed = ownDetailed.reduce(
          (s, m) => s + (m.redQuench || 0),
          0
      );
      const totalOwnPower = ownDetailed.reduce((s, m) => s + (m.power || 0), 0);
      battleInfo.value.ownClub.quenchNum = totalOwnRed;
      if (totalOwnPower > 0) {
        battleInfo.value.ownClub.power = totalOwnPower;
      }
    }

    // 8. 预拉取个人进攻战报
    try {
      const atkRes: any = await tokenStore.sendMessageWithPromise(
          tokenId,
          "club_getattackrecord",
          {},
          5000
      );
      if (Array.isArray(atkRes?.records)) {
        cachedAttackRecords.value = atkRes.records;
      }
    } catch (e) {
      console.warn("未能拉取个人进攻战报:", e);
    }

    // 9. 拉取本组 4 俱乐部排位天梯榜
    try {
      const grpRes: any = await tokenStore.sendMessageWithPromise(
          tokenId,
          "club_getgrouprank",
          {},
          5000
      );
      if (Array.isArray(grpRes?.rankList)) {
        groupRankData.value = grpRes.rankList;
      }
    } catch (e) {
      console.warn("未能拉取排位天梯榜:", e);
    }

    // 10. 汇总全员出刀与防守战报
    try {
      await aggregateAllMemberAttacks(tokenId, selectedMatchDay.value);
    } catch (e) {
      console.warn("未能聚合全员进攻战报:", e);
    }

    message.success(`营地挑战(${displayOppName})数据加载完成`);
  } catch (err: any) {
    emptyHint.value = `查询失败: ${err.message || "网络异常"}`;
    message.error(emptyHint.value);
  } finally {
    loading.value = false;
  }
};

/**
 * 计算指定比赛日的当日时间窗口（本地时区当天 00:00 ~ 次日 00:00，毫秒）
 * 依据 club_getinfo 返回的 phase（周更新周期周一日期，如 "260907"）推算每个比赛日的具体日期，
 * 与 weeklyStats 中 oppoMap 比赛日期的推算方式保持一致。
 *
 * @param {number} day 比赛日星期编号 (周日=0, 周一=1 ...)
 * @returns {{startMs: number, endMs: number} | null} 当日毫秒时间窗口；phase 缺失时返回 null（不过滤）
 */
const getMatchDayRange = (
    day: number
): { startMs: number; endMs: number } | null => {
  const phase = parsePhase(String(rawClubData.value?.phase || ""));
  if (!phase) return null;
  // 周一为周期起点，周日跨到周末尾
  const matchDt = new Date(
      phase.y,
      phase.m,
      phase.d + weekdayToPhaseOffset(day)
  );
  const startMs = new Date(
      matchDt.getFullYear(),
      matchDt.getMonth(),
      matchDt.getDate()
  ).getTime();
  return { startMs, endMs: startMs + 24 * 60 * 60 * 1000 };
};

/**
 * 判断战报 created 时间戳是否落在指定比赛日的当日时间窗口内（秒级/毫秒级均兼容）
 * 服务器接口不按查询日过滤历史记录，客户端按窗口过滤，避免历史数据累计到当天统计。
 *
 * @param {number|string} ts 战报 created 时间戳
 * @param {number} day 比赛日星期编号 (周日=0)
 * @returns {boolean} 是否属于该比赛日；phase 缺失时恒为 true（不过滤）
 */
const isRecordInMatchDay = (ts: any, day: number): boolean => {
  const range = getMatchDayRange(day);
  if (!range) return true;
  const n = Number(ts);
  const ms = n > 10000000000 ? n : n * 1000;
  return ms >= range.startMs && ms < range.endMs;
};

/**
 * 并发汇总双方公会出刀战报与防守数据
 *
 * 1. 遍历 oppoMap 对手据点 challengeCnt 与 failCnt 统计我方出刀数据；
 * 2. 调用 club_getdefenserecord 拉取据点战报，汇总出刀明细与防守流水；
 * 3. 按比赛日时间窗口过滤战报，计算胜负场次与胜率；
 * 4. 汇总当周防守数据并更新成员列表。
 *
 * 说明：镜像据点作为独立实体，使用 ${roleId}_${isMirror} 复合键隔离本体与镜像流水，
 * 并通过战报全局唯一 recordName（或特征键）Set 去重，防止多镜像导致出刀数成倍虚高。
 *
 * @param {string} tokenId 账号凭证
 * @param {number} day 比赛日编号
 */
const aggregateAllMemberAttacks = async (tokenId: string, day: number) => {
  const oppo = matchDayList.value.find((d) => d.day === day);
  if (!oppo || !oppo.defenders) return;

  const oppDefenders = Object.values(oppo.defenders) as any[];
  const ourDefenders = ownMembers.value;

  // 全实时策略：每次聚合前清空上一轮的当周防守统计
  weeklyDefenseStatsMap.value = new Map();

  const ourStats = new Map<
      number,
      {
        roleId: number;
        name: string;
        attackCnt: number;
        winCnt: number;
        lossCnt: number;
        attacks: any[];
      }
  >();

  const defRecordsMap = new Map<string, any[]>();

  let ourTotalAttacks = 0;
  let ourTotalWins = 0;
  let ourTotalLosses = 0;

  let oppTotalAttacks = 0;
  let oppTotalWins = 0;
  let oppTotalLosses = 0;

  // 1. 统计我方出手：读取对手据点 challengeCnt 与 failCnt 计算出刀与胜负
  //    failCnt 语义已用 100 条今日战报逐成员比对钉死：failCnt = 攻击方挑战失败次数 = 该据点防守成功次数；
  //    故我方挑战成功(胜) = challengeCnt - failCnt，我方挑战失败 = failCnt
  for (const d of oppDefenders as any[]) {
    const cnt = d.challengeCnt || 0;
    const defSucc = d.failCnt || 0; // 对手据点防守成功次数 = 我方挑战失败次数
    ourTotalAttacks += cnt;
    ourTotalWins += Math.max(0, cnt - defSucc);
    ourTotalLosses += defSucc;
  }

  // 1b. 并发拉取对手防守据点战报（即我方出刀战报）：仅当前比赛日可查（往日返回 200020），
  //     用于补充每刀明细与成员归属，不重复累加总出手数（总数已由 challengeCnt 真值提供）
  //     使用 recordName 全局唯一键 Set 去重，防止镜像据点或同角色复用导致战报重复累计
  const seenOppDefRecords = new Set<string>();
  const oppDefPromise = Promise.all(
      oppDefenders.map(async (d: any) => {
        try {
          const defRes: any = await tokenStore.sendMessageWithPromise(
              tokenId,
              "club_getdefenserecord",
              { targetId: d.roleId, targetIsMirror: !!d.mirror },
              5000
          );
          if (Array.isArray(defRes?.records)) {
            for (const r of defRes.records) {
              // 过滤非指定比赛日的战报
              if (!isRecordInMatchDay(r.created, day)) continue;

              // 全局战报去重（根据全局唯一 recordName 或特征键，避免镜像据点或同角色复用导致战报重复累计）
              const recordKey =
                  r.recordName ||
                  `${r.created}_${r.roleId}_${r.nodeId ?? d.slot ?? ""}_${r.isWin}`;
              if (seenOppDefRecords.has(recordKey)) continue;
              seenOppDefRecords.add(recordKey);

              // 挑战方攻破判定：对手据点记录中 isWin 为 false 表示攻破成功
              const attackerWon = r.isWin === false;

              const attackerRoleId = r.roleId;
              let cur = ourStats.get(attackerRoleId);
              if (!cur) {
                cur = {
                  roleId: attackerRoleId,
                  name: r.name,
                  attackCnt: 0,
                  winCnt: 0,
                  lossCnt: 0,
                  attacks: [],
                };
                ourStats.set(attackerRoleId, cur);
              }
              cur.attackCnt++;
              if (attackerWon) cur.winCnt++;
              else cur.lossCnt++;

              cur.attacks.push({
                attackType: 1,
                winFlag: attackerWon, // 我方进攻成功
                timestamp: r.created,
                difficulty: r.difficulty,
                nodeId: r.nodeId,
                targetRoleInfo: {
                  roleId: d.roleId,
                  name: d.name,
                  legionName: oppo.name || "敌方俱乐部",
                  headImg: d.headImg || "/icons/xiaoyugan.png",
                  power: d.power,
                },
              });
            }
          }
        } catch (e) {
          // 忽略单据点拉取失败
        }
      })
  );

  // 2. 并发拉取我方防守据点战报
  const seenOurDefRecords = new Set<string>();
  const ourDefPromise = Promise.all(
      ourDefenders.map(async (m: any) => {
        try {
          const defRes: any = await tokenStore.sendMessageWithPromise(
              tokenId,
              "club_getdefenserecord",
              { targetId: m.id || m.roleId, targetIsMirror: !!m.mirror },
              5000
          );
          if (Array.isArray(defRes?.records)) {
            const list: any[] = [];
            // 累加当周防守数据
            const w = {
              challengeCnt: 0,
              defWins: 0,
              defLosses: 0,
              defWinRate: "—",
              defWinRateNum: -1,
            };
            for (const r of defRes.records) {
              // 当周防守统计累加
              w.challengeCnt++;
              if (r.isWin === true) w.defWins++;
              else w.defLosses++;

              // 过滤非指定比赛日的战报
              if (!isRecordInMatchDay(r.created, day)) continue;

              // 全局战报去重（避免镜像据点或同角色复用导致对手出刀数据被多次翻倍累计）
              const recordKey =
                  r.recordName ||
                  `${r.created}_${r.roleId}_${r.nodeId ?? m.slot ?? ""}_${r.isWin}`;
              if (!seenOurDefRecords.has(recordKey)) {
                seenOurDefRecords.add(recordKey);
                oppTotalAttacks++;
                // 防守记录判定：isWin 为 true 代表防守守住，false 代表失守
                const oppAttackerWon = r.isWin === false;
                if (oppAttackerWon) oppTotalWins++;
                else oppTotalLosses++;
              }

              const defenderWon = r.isWin === true;
              list.push({
                attackType: 0,
                winFlag: defenderWon, // 我方防守成功（对方挑战失败）
                timestamp: r.created,
                difficulty: r.difficulty,
                nodeId: r.nodeId,
                targetRoleInfo: {
                  roleId: r.roleId,
                  name: r.name,
                  legionName: r.legionName || oppo.name || "敌方俱乐部",
                  headImg: r.headImg || "/icons/xiaoyugan.png",
                  power: r.power,
                },
              });
            }
            list.sort((a, b) => b.timestamp - a.timestamp);
            // 使用复合键 ${roleId}_${isMirror} 缓存，隔离本体与镜像流水
            const memberRoleId = m.id || m.roleId;
            const mirrorKey = buildMirrorKey(memberRoleId, !!m.mirror);
            defRecordsMap.set(mirrorKey, list);
            // 计算当周防守胜率并写入周统计（复合键，本体与镜像独立讨论）
            w.defWinRate =
                w.challengeCnt > 0
                    ? ((w.defWins / w.challengeCnt) * 100).toFixed(1) + "%"
                    : "—";
            w.defWinRateNum =
                w.challengeCnt > 0 ? (w.defWins / w.challengeCnt) * 100 : -1;
            weeklyDefenseStatsMap.value.set(mirrorKey, w);
          }
        } catch (e) {
          // 忽略单据点拉取失败
        }
      })
  );

  await Promise.all([oppDefPromise, ourDefPromise]);

  // 对每个成员的主动出刀记录按时间倒序排序
  ourStats.forEach((entry) => {
    entry.attacks.sort((a, b) => b.timestamp - a.timestamp);
  });

  memberAttackStatsMap.value = ourStats;
  memberDefenseRecordsMap.value = defRecordsMap;

  // 计算双方总体出手胜率
  const ourWinRate =
      ourTotalAttacks > 0
          ? ((ourTotalWins / ourTotalAttacks) * 100).toFixed(1)
          : "0.0";
  const oppWinRate =
      oppTotalAttacks > 0
          ? ((oppTotalWins / oppTotalAttacks) * 100).toFixed(1)
          : "0.0";

  // 防守维度：从我方据点拉到的战报是"对手出手"，从对手据点拉到的战报是"我方出手"
  // 我方防守胜率 = 对手进攻失败(oppTotalLosses) / 对手进攻总次数(oppTotalAttacks)
  // 敌方防守胜率 = 我方进攻失败(ourTotalLosses) / 我方进攻总次数(ourTotalAttacks)
  const ourDefWinRate =
      oppTotalAttacks > 0
          ? ((oppTotalLosses / oppTotalAttacks) * 100).toFixed(1)
          : "0.0";
  const oppDefWinRate =
      ourTotalAttacks > 0
          ? ((ourTotalLosses / ourTotalAttacks) * 100).toFixed(1)
          : "0.0";

  todayCombatStats.value = {
    loaded: true,
    ourClub: {
      name: battleInfo.value?.ownClub?.name || "我方俱乐部",
      totalAttacks: ourTotalAttacks,
      wins: ourTotalWins,
      losses: ourTotalLosses,
      winRate: ourWinRate,
      // 我方防守维度（对手打我方据点的战报）
      defTotal: oppTotalAttacks,
      defWins: oppTotalLosses, // 对手进攻失败 = 我方守住
      defLosses: oppTotalWins, // 对手进攻成功 = 我方失守
      defWinRate: ourDefWinRate,
    },
    oppClub: {
      name: oppo.name || "匹配俱乐部",
      totalAttacks: oppTotalAttacks,
      wins: oppTotalWins,
      losses: oppTotalLosses,
      winRate: oppWinRate,
      // 敌方防守维度（我方打对手据点的战报）
      defTotal: ourTotalAttacks,
      defWins: ourTotalLosses, // 我方进攻失败 = 敌方守住
      defLosses: ourTotalWins, // 我方进攻成功 = 敌方失守
      defWinRate: oppDefWinRate,
    },
  };

  // 将精确出手信息与防守信息完整注入到 ownMembers 每一个成员对象中
  injectAttackStatsIntoOwnMembers();
};

/**
 * 检查今日比赛是否已开战
 *
 * 检查当前用户出刀数以及双方据点被挑战次数。
 */
const todayBattleStarted = computed(() => {
  const todayKey = formatDateKey(new Date());
  if ((rawSiegeData.value?.attackMap?.[todayKey]?.attackCnt || 0) > 0) {
    return true;
  }
  return (
      ownMembers.value.some((m: any) => (m.challengeCnt || 0) > 0) ||
      opponentMembers.value.some((m: any) => (m.challengeCnt || 0) > 0)
  );
});

/**
 * 将出刀与防守统计注入到 ownMembers 列表中
 *
 * 说明：
 * - 镜像据点为系统填充的虚拟防守据点，作为独立个体本身无出战行为，不继承本体的主动出刀统计；
 * - 防守信息（守住/失守/防守胜率）从 club_getinfo 的 challengeCnt / failCnt 真值直接计算；
 * - failCnt 语义已用 100 条今日战报逐成员比对钉死：failCnt = 攻击方挑战失败次数 = 我方防守成功(守住)次数；
 *   我方失守次数 = 遭遇挑战次数 - failCnt。
 */
const injectAttackStatsIntoOwnMembers = () => {
  ownMembers.value = ownMembers.value.map((m: any) => {
    const isMirror = !!m.mirror;
    const stats = isMirror
        ? null
        : memberAttackStatsMap.value.get(Number(m.id)) ||
        memberAttackStatsMap.value.get(m.id as any);

    // 1. 出手信息
    const realAttackCnt = stats ? stats.attackCnt : 0;
    const attackWins = stats ? stats.winCnt : 0;
    const attackLosses = stats ? stats.lossCnt : 0;
    const attackWinRateNum =
        realAttackCnt > 0 ? (attackWins / realAttackCnt) * 100 : -1;
    const attackWinRate =
        realAttackCnt > 0 ? attackWinRateNum.toFixed(1) + "%" : "—";

    // 判定成员出战状态与出刀次数文本
    const status = getAttackStatus(realAttackCnt);
    const attackStatusText = status.text;
    const attackStatusType = status.type;

    // 2. 防守信息：计算防守守住次数、失守次数与防守胜率
    //    failCnt 语义已用 100 条今日战报逐成员比对钉死：failCnt = 攻击方挑战失败次数 = 我方防守成功(守住)次数；
    //    我方失守次数 = 遭遇挑战次数 - failCnt
    const challengeCnt = m.challengeCnt || 0;
    const defWins = m.failCnt || 0;
    const defLosses = Math.max(0, challengeCnt - defWins);
    const defWinRateNum =
        challengeCnt > 0 ? (defWins / challengeCnt) * 100 : -1;
    const defWinRate = challengeCnt > 0 ? defWinRateNum.toFixed(1) + "%" : "—";

    // 3. 今日未开战时将今日战功归 0，开战后读取各自据点的 score
    const todayScore = todayBattleStarted.value ? m.score || 0 : 0;

    return {
      ...m,
      realAttackCnt,
      attackWins,
      attackLosses,
      attackWinRate,
      attackWinRateNum,
      attackStatusText,
      attackStatusType,
      challengeCnt,
      defLosses,
      defWins,
      defWinRate,
      defWinRateNum,
      todayScore,
    };
  });
};

/**
 * 切换比赛日（周二/周三/周四）
 * 实时拉取对应比赛日的据点布阵与战报数据。
 *
 * @param {number} day 比赛日编号 (2, 3, 4)
 */
const handleMatchDayChange = async (day: number) => {
  selectedMatchDay.value = day;

  const oppo = matchDayList.value.find((d) => d.day === day);
  if (!oppo || !oppo.defenders) return;

  const tokenId = tokenStore.selectedToken?.id;
  if (!tokenId) return;

  const fetchId = ++currentFetchToken;
  loading.value = true;

  try {
    // 1. 实时重拉 club_getinfo，刷新我方成员当日 challengeCnt/failCnt/score/defeated
    const clubInfoRes: any = await tokenStore.sendMessageWithPromise(
        tokenId,
        "club_getinfo",
        {},
        8000
    );
    if (currentFetchToken !== fetchId || selectedMatchDay.value !== day) return;
    const clubData = clubInfoRes?.club || {};
    rawClubData.value = clubData;
    rawSiegeData.value = clubInfoRes?.siege || {};
    const freshOwn = clubData.members || {};
    ownMembers.value = ownMembers.value.map((m: any) => {
      const fresh = freshOwn[m.id] || freshOwn[String(m.id)];
      if (!fresh) return m;
      return {
        ...m,
        score: fresh.score ?? m.score,
        defeated: fresh.defeated ?? m.defeated,
        challengeCnt: fresh.challengeCnt ?? 0,
        failCnt: fresh.failCnt ?? 0,
        mirror: fresh.mirror !== undefined ? !!fresh.mirror : m.mirror,
      };
    });

    // 2. 实时重建对手据点列表
    const oppDefendersEntries = Object.entries(oppo.defenders || {}) as [
      string,
      any
    ][];
    const initialMembers = oppDefendersEntries.map(
        ([slotKey, d]: [string, any], idx: number) =>
            buildInitialMember(slotKey, d, idx, oppo.name, "对手成员")
    );
    const oppClubObj = {
      id: oppo.legionId || "未知",
      name: oppo.name,
      serverId: oppo.viewId ? `${oppo.viewId}` : "跨服",
      logo: oppo.logo || "/icons/xiaoyugan.png",
      quenchNum: 0,
      power: oppo.power || 0,
      announcement: "营地挑战匹配对战俱乐部",
    };
    battleInfo.value.opponentClub = oppClubObj;
    opponentMembers.value = initialMembers;
    rankText.value = `营地挑战对决 · VS ${oppo.name}`;

    // 3. 实时拉取对手据点布阵与全量战报聚合
    if (initialMembers.length > 0) {
      const detailed = await fetchMembersInChunks(
          tokenId,
          initialMembers.map((o) => ({ id: o.id, base: o }))
      );
      if (currentFetchToken !== fetchId || selectedMatchDay.value !== day)
        return;
      const totalOppRed = detailed.reduce((s, m) => s + (m.redQuench || 0), 0);
      const totalOppPower = detailed.reduce((s, m) => s + (m.power || 0), 0);
      oppClubObj.quenchNum = totalOppRed;
      if (totalOppPower > 0) {
        oppClubObj.power = totalOppPower;
      }
      opponentMembers.value = detailed;
    }
    await aggregateAllMemberAttacks(tokenId, day);
  } catch (e) {
    console.warn("切换比赛日加载失败:", e);
  } finally {
    if (currentFetchToken === fetchId) {
      loading.value = false;
    }
  }
};

/**
 * 呼出成员对战战报流水对话框
 *
 * @param {Object} player 目标玩家对象
 */
const openDuelModal = async (player: any) => {
  targetPlayer.value = player;
  showDuelModal.value = true;
  modalLoading.value = true;
  modalTab.value = "offense";
  playerAttackRecords.value = [];
  playerDefenseRecords.value = [];

  try {
    const tokenId = tokenStore.selectedToken?.id;
    if (!tokenId) return;

    const isOpponent = selectedSide.value === "opponent";
    const isMirror = !!player.mirror;

    if (isOpponent) {
      // 目标是匹配敌方据点守军：
      // 其防守流水：拉取 club_getdefenserecord 查看我方哪些成员攻打了他
      const defRes: any = await tokenStore.sendMessageWithPromise(
          tokenId,
          "club_getdefenserecord",
          { targetId: player.id, targetIsMirror: isMirror },
          5000
      );
      if (Array.isArray(defRes?.records)) {
        playerDefenseRecords.value = defRes.records
            .filter((r: any) =>
                isRecordInMatchDay(r.created, selectedMatchDay.value)
            )
            .map((r: any) =>
                mapRecordToBattle(r, {
                  attackType: 0,
                  // 严格事实（isWin 为记录归属者=防守方视角）：true=对手守军防守成功
                  winFlag: r.isWin === true,
                  legionName: battleInfo.value?.ownClub?.name || "我方俱乐部",
                })
            );
      }
      playerAttackRecords.value = [];
    } else {
      // 目标是我方俱乐部成员：
      const roleIdNum = Number(player.id);
      // 1. 出手信息（我方进攻）：镜像据点为系统填充的虚拟防守据点，作为独立个体无主动出战出刀记录
      if (isMirror) {
        playerAttackRecords.value = [];
      } else {
        const s =
            memberAttackStatsMap.value.get(roleIdNum) ||
            memberAttackStatsMap.value.get(player.id);
        if (s && s.attacks.length > 0) {
          playerAttackRecords.value = s.attacks;
        } else if (
            roleIdNum === Number(tokenStore.selectedToken?.roleId) &&
            cachedAttackRecords.value.length > 0
        ) {
          playerAttackRecords.value = cachedAttackRecords.value
              .filter((r: any) =>
                  isRecordInMatchDay(r.created, selectedMatchDay.value)
              )
              .map((r: any) =>
                  mapRecordToBattle(r, {
                    attackType: 1,
                    // 进攻信息：挑战成功就是挑战成功！
                    winFlag: r.isWin === true,
                    legionName:
                        battleInfo.value?.opponentClub?.name || "敌方俱乐部",
                  })
              );
        } else {
          playerAttackRecords.value = [];
        }
      }

      // 2. 防守信息（匹配俱乐部打我们）：使用 ${roleId}_${isMirror} 复合键隔离本体与镜像流水
      const cachedDef = memberDefenseRecordsMap.value.get(
          buildMirrorKey(roleIdNum, isMirror)
      );
      if (cachedDef && cachedDef.length > 0) {
        playerDefenseRecords.value = cachedDef;
      } else {
        const defRes: any = await tokenStore.sendMessageWithPromise(
            tokenId,
            "club_getdefenserecord",
            { targetId: player.id, targetIsMirror: isMirror },
            5000
        );
        if (Array.isArray(defRes?.records)) {
          playerDefenseRecords.value = defRes.records
              .filter((r: any) =>
                  isRecordInMatchDay(r.created, selectedMatchDay.value)
              )
              .map((r: any) =>
                  mapRecordToBattle(r, {
                    attackType: 0,
                    // 严格事实（isWin 为记录归属者=防守方视角）：true=我方守军防守成功
                    winFlag: r.isWin === true,
                    legionName:
                        battleInfo.value?.opponentClub?.name || "敌方俱乐部",
                  })
              );
        }
      }
    }
  } catch (e) {
    console.warn("拉取对战战报流水异常:", e);
  } finally {
    modalLoading.value = false;
  }
};

/**
 * 导出全景长图
 */
const handleExportImage = async () => {
  if (!exportDom.value) return;
  exporting.value = true;
  message.loading("正在渲染长图，请稍候...");

  try {
    const canvas = await html2canvas(exportDom.value, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#f5f7fa",
      logging: false,
    });

    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `营地挑战阵容_${
        selectedSide.value === "opponent" ? "敌方" : "我方"
    }.png`;
    link.click();
    message.success("长图导出成功！");
  } catch (err: any) {
    message.error("导出长图失败: " + err.message);
  } finally {
    exporting.value = false;
  }
};

// 表格列定义 (包含核心真实 1~5 号位布阵卡片列)
// 布阵大表分区：按 slot 计算 zone = floor((slot-1)/10)+1，区内按据点序号排列
const zoneLineupGroups = computed(() => {
  const zoneMap = new Map<number, any[]>();
  const sorted = [...currentMemberList.value].sort(
      (a, b) => (a.slot || 0) - (b.slot || 0)
  );
  for (const m of sorted) {
    const zone = Math.floor(((m.slot || 1) - 1) / 10) + 1;
    if (!zoneMap.has(zone)) zoneMap.set(zone, []);
    zoneMap.get(zone)!.push(m);
  }
  return [...zoneMap.keys()]
      .sort((a, b) => a - b)
      .map((zone) => {
        const members = zoneMap.get(zone)!;
        return {
          zone,
          label: `${zone}区`,
          range: `#${(zone - 1) * 10 + 1} ~ #${zone * 10}`,
          members,
          total: members.length,
        };
      });
});

// 精简布阵图标：一排武将小头像（参照对手列表 cell-formation 风格）
const renderFormationIcons = (row: any) => {
  const heroes = row.heroList || [];
  if (!heroes.length) return h("span", { class: "text-muted" }, "暂无布阵");
  return h(
      "div",
      { class: "cell-formation" },
      heroes.map((hero: any, idx: number) => {
        const meta: any = HERO_DICT[hero.heroId] || {};
        const avatar = meta.avatar
            ? import.meta.env.BASE_URL + meta.avatar.replace(/^\//, "")
            : "";
        const tip = `${hero.slotIndex}号位 ${hero.heroName}${
            hero.red ? ` (${hero.red}红)` : ""
        }`;
        return avatar
            ? h("img", {
              class: "cell-hero",
              key: idx,
              src: avatar,
              alt: hero.heroName,
              title: tip,
            })
            : h(
                "div",
                { class: "cell-hero cell-hero-ph", key: idx, title: tip },
                (hero.heroName || "?").substring(0, 1)
            );
      })
  );
};

// 宠物单元格：宠物图标 + 名称（按品质着色），数据源为成员 petId
const renderPetCell = (row: any) => {
  const petId = row.petId;
  if (!petId) return h("span", { class: "text-muted" }, "—");
  const dict: any = PET_DICT[petId] || {};
  const quality = getPetQuality(petId);
  const name = dict.name || `宠物${petId}`;
  const children: any[] = [];
  if (dict.icon) {
    children.push(
        h("img", {
          class: "cell-pet-icon",
          src: dict.icon,
          alt: name,
          title: `${name}（${quality.name}）`,
        })
    );
  }
  children.push(
      h(
          "span",
          { class: "cell-pet-name", style: { color: quality.color } },
          name
      )
  );
  return h("div", { class: "cell-pet" }, children);
};

// 详细武将布阵大表列定义（精简版：据点/头像/名字/战力/宠物/红淬/珍卡/布阵图标/流派/操作）
const lineupColumns = [
  {
    title: "据点",
    key: "slot",
    width: 56,
    align: "center",
    render: (row: any) =>
        h("span", { class: "cell-node" }, `#${row.slot || 1}`),
  },
  {
    title: "头像",
    key: "headImg",
    width: 48,
    align: "center",
    render: (row: any) => renderAvatarCell(row, 30),
  },
  {
    title: "名字",
    key: "name",
    width: 120,
    align: "left",
    ellipsis: { tooltip: true },
    render: (row: any) => renderNameCell(row, openDuelModal),
  },
  {
    title: "战力",
    key: "power",
    width: 92,
    align: "center",
    render: (row: any) => renderPowerCell(row),
  },
  {
    title: "宠物",
    key: "petId",
    width: 96,
    align: "center",
    render: (row: any) => renderPetCell(row),
  },
  {
    title: "红淬",
    key: "redQuench",
    width: 62,
    align: "center",
    render: (row: any) =>
        h(
            "span",
            { style: { color: "#ff4d4f", fontWeight: "700" } },
            row.redQuench || 0
        ),
  },
  {
    title: "珍卡",
    key: "legacy",
    width: 76,
    align: "center",
    render: (row: any) => {
      const cfg = legacycolor[row.legacy];
      if (!row.legacy || !cfg) return h("span", { class: "text-muted" }, "—");
      return h(
          NTag,
          {
            size: "small",
            bordered: false,
            color: { color: cfg.value, textColor: "#fff" },
          },
          { default: () => cfg.name }
      );
    },
  },
  {
    title: "布阵",
    key: "lineup",
    minWidth: 150,
    align: "left",
    render: (row: any) => renderFormationIcons(row),
  },
  {
    title: "阵容流派",
    key: "lineupType",
    width: 92,
    align: "center",
    render: (row: any) => {
      const type = row.lineupType || "其他";
      const rule = LINEUP_RULES.find((r) => r.name === type);
      const colorProps = rule?.colorProps || {
        color: "#e8e8e8",
        textColor: "#444",
      };
      return h(
          NTag,
          { size: "small", bordered: false, color: colorProps },
          { default: () => type }
      );
    },
  },
  {
    title: "操作",
    key: "action",
    width: 78,
    align: "center",
    fixed: "right",
    render: (row: any) => renderActionCell(row, openDuelModal),
  },
];

// 监听 Token 切换自动查询
watch(
    () => tokenStore.selectedToken?.id,
    (newId) => {
      if (newId) fetchCampChallengeData();
    }
);

onMounted(() => {
  if (tokenStore.selectedToken) {
    fetchCampChallengeData();
  }
});
</script>

<style scoped>
.camp-challenge-container {
  padding: 16px;
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  flex-wrap: wrap;
  gap: 8px;
}

.toolbar .left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.match-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--n-text-color);
}

.toolbar .right {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 俱乐部 VS 阵营对比卡片 (参考蟠桃园) */
.header-section {
  margin-bottom: 16px;
}

.club-vs-container {
  display: flex;
  align-items: stretch;
  background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  color: #fff;
}

.club-info {
  flex: 1;
  padding: 16px 20px;
  transition: all 0.3s;
}

.club-info.highlight-side {
  background: rgba(255, 255, 255, 0.05);
}

.club-details .club-id-text {
  font-size: 12px;
  color: #94a3b8;
  margin-bottom: 4px;
}

.club-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.club-server {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  background: #3b82f6;
  color: #fff;
}

.club-name {
  font-size: 17px;
  font-weight: 700;
}

.club-power-text {
  font-size: 13px;
  color: #fbbf24;
  margin-bottom: 4px;
}

.club-announce-text {
  font-size: 12px;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* VS 徽章 */
.vs-badge-container {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 0 16px;
  background: rgba(0, 0, 0, 0.2);
}

.vs-badge {
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 2px;
}

.vs-v {
  color: #ef4444;
}

.vs-s {
  color: #3b82f6;
}

.rank-badge-text {
  margin-top: 4px;
}

/* 营地挑战周期与双维度统计面板（当周与当天） */
.camp-statistics-section {
  margin-bottom: 16px;
}

.stats-panels-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

@media (max-width: 960px) {
  .stats-panels-grid {
    grid-template-columns: 1fr;
  }
}

.stats-panel {
  background: var(--n-card-color, #ffffff);
  border: 1px solid var(--n-border-color, #e2e8f0);
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: all 0.2s ease;
}

.stats-panel:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.weekly-panel {
  border-top: 3px solid #3b82f6;
}

.daily-panel {
  border-top: 3px solid #ef4444;
}

.panel-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.panel-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-icon {
  font-size: 18px;
  color: #3b82f6;
}

.panel-icon.flame {
  color: #ef4444;
}

.panel-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--n-text-color);
}

.panel-subtitle {
  font-size: 12px;
  color: #64748b;
}

.opp-highlight {
  font-weight: 700;
  color: #ef4444;
}

.stat-metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

@media (max-width: 600px) {
  .stat-metrics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.metric-card {
  background: var(--n-color-embedded, rgba(0, 0, 0, 0.02));
  border: 1px solid var(--n-border-color, #f1f5f9);
  border-radius: 8px;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.metric-label {
  font-size: 11px;
  color: #64748b;
  margin-bottom: 4px;
}

.metric-value {
  font-size: 14px;
  font-weight: 700;
  color: var(--n-text-color);
}

.metric-value.highlight {
  color: #6366f1;
}

.metric-value.personal-score {
  color: #f59e0b;
  display: flex;
  align-items: center;
  gap: 4px;
}

.metric-value.win-stat {
  color: #10b981;
}

.metric-value.dan-value {
  font-size: 12px;
  color: #3b82f6;
}

.metric-value.progress-value {
  font-size: 12px;
  color: #ef4444;
}

.metric-unit {
  font-size: 11px;
  font-weight: normal;
  color: #94a3b8;
  margin-left: 2px;
}

.sub-rate {
  font-size: 11px;
  font-weight: normal;
  color: #64748b;
  margin-left: 2px;
}

.level-tag {
  font-size: 10px;
}

/* 本周排位赛程速览卡片 */
.weekly-schedule-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--n-color-embedded, rgba(0, 0, 0, 0.02));
  padding: 8px 10px;
  border-radius: 8px;
}

.schedule-title {
  font-size: 11px;
  color: #64748b;
  font-weight: 600;
}

.schedule-chips {
  display: flex;
  gap: 8px;
  overflow-x: auto;
}

.schedule-chip {
  flex: 1;
  min-width: 100px;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  background: var(--n-card-color, #ffffff);
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.schedule-chip:hover {
  border-color: #3b82f6;
}

.schedule-chip.active {
  border-color: #3b82f6;
  background: rgba(59, 130, 246, 0.06);
}

.chip-day {
  font-size: 10px;
  color: #64748b;
  font-weight: 600;
}

.chip-opp-name {
  font-size: 12px;
  font-weight: 700;
  color: var(--n-text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chip-power {
  font-size: 11px;
  color: #f59e0b;
  font-weight: 600;
}

/* 敌方击破进度条 */
.defense-progress-box {
  background: var(--n-color-embedded, rgba(0, 0, 0, 0.02));
  padding: 8px 10px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #64748b;
  font-weight: 600;
}

/* 阵容流派统计条 */
.lineup-summary-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  background: rgba(0, 0, 0, 0.02);
  border-radius: 8px;
}

.lineup-stats-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--n-text-color);
}

.lineup-stats-tag {
  font-weight: 600;
}

/* 真实布阵 1~5 号位卡片 */
.lineup-cards-wrapper {
  display: flex;
  gap: 6px;
  flex-wrap: nowrap;
}

.hero-lineup-card {
  flex: 1;
  min-width: 110px;
  padding: 4px 6px;
  background: var(--n-card-color, rgba(0, 0, 0, 0.03));
  border: 1px solid var(--n-border-color, #e2e8f0);
  border-radius: 6px;
  font-size: 11px;
}

.hero-card-header {
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.hero-slot-badge {
  font-size: 10px;
  padding: 1px 4px;
  background: #6366f1;
  color: #fff;
  border-radius: 3px;
}

.hero-name {
  font-weight: 700;
  color: var(--n-text-color);
}

.hero-red {
  color: #ef4444;
  font-weight: 600;
}

.hb-badge {
  font-size: 10px;
  padding: 1px 4px;
  background: #f59e0b;
  color: #fff;
  border-radius: 3px;
}

.hero-card-pearl {
  margin-top: 2px;
  font-size: 10px;
  color: #059669;
}

.text-muted {
  color: #94a3b8;
}

.loading-state,
.empty-state {
  padding: 60px 0;
  display: flex;
  justify-content: center;
  align-items: center;
}

/* 成员对战战报流水模态框 */
.duel-content {
  padding: 10px;
}

.duel-player-header {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 16px;
}

.duel-player-info h3 {
  margin: 0 0 4px;
  font-size: 16px;
}

.duel-player-info p {
  margin: 2px 0;
  font-size: 12px;
  color: #64748b;
}

/* 战报明细选项卡与交战流水列表 */
.player-modal-tabs {
  margin-top: 10px;
}

.battle-records-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0;
}

.personal-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 6px;
}

.summary-box {
  background: var(--n-card-color, rgba(0, 0, 0, 0.03));
  border: 1px solid var(--n-border-color, #e2e8f0);
  border-radius: 8px;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.summary-box .s-label {
  font-size: 11px;
  color: #64748b;
}

.summary-box .s-val {
  font-size: 16px;
  font-weight: 700;
}

.highlight-text {
  color: #6366f1;
}

.combat-list-container {
  max-height: 380px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 4px;
}

.combat-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  background: var(--n-card-color, rgba(0, 0, 0, 0.01));
  transition: all 0.2s ease;
}

.combat-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.combat-item.combat-win {
  border-left: 4px solid #10b981;
  background: rgba(16, 185, 129, 0.03);
}

.combat-item.combat-loss {
  border-left: 4px solid #ef4444;
  background: rgba(239, 68, 68, 0.03);
}

.combat-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 170px;
}

.combat-type-tag {
  font-weight: 600;
}

.combat-time {
  font-size: 12px;
  color: #94a3b8;
}

.combat-center {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  margin: 0 12px;
}

.vs-text {
  font-size: 12px;
  color: #64748b;
  font-weight: 600;
}

.enemy-avatar {
  flex-shrink: 0;
}

.enemy-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--n-text-color);
}

.enemy-power {
  font-size: 12px;
  color: #f59e0b;
  font-weight: 500;
}

.combat-right {
  display: flex;
  align-items: center;
}

.empty-combat-state {
  padding: 40px 0;
  display: flex;
  justify-content: center;
}

.date-picker-input {
  width: 130px;
}

/* ================= 4 大战术视图 Tab 与容器 ================= */
.view-tabs-container {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-bottom: 16px;
}

.modal-sub-nav {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 12px;
}

.tab-item-content {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 14px;
}

.views-content-wrapper {
  margin-top: 8px;
}

/* ================= 视图 1：30 人据点沙盘与卡片网格 ================= */
.battle-map-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.map-control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--n-card-color, #ffffff);
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  flex-wrap: wrap;
  gap: 12px;
}

.map-side-indicator {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.indicator-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--n-text-color);
}

.indicator-sub {
  font-size: 12px;
  color: #64748b;
}

.map-metrics-summary {
  display: flex;
  align-items: center;
  gap: 8px;
}

.map-filters-group {
  display: flex;
  align-items: center;
}

/* ---------- 分区容器 ---------- */
.fortress-zones {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.fortress-zone-block {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  background: var(--n-color-embedded, rgba(0, 0, 0, 0.015));
  border-radius: 12px;
  border: 1px solid var(--n-border-color, #eef2f6);
}

/* ---------- 分区标题头 ---------- */
.zone-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  background: linear-gradient(
      90deg,
      rgba(59, 130, 246, 0.1),
      rgba(59, 130, 246, 0.02)
  );
  border-left: 4px solid #3b82f6;
  border-radius: 6px;
  flex-wrap: wrap;
}

.zone-header-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.zone-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--n-text-color);
  letter-spacing: 0.3px;
}

.zone-range {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
}

.zone-stats {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.zone-progress {
  width: 120px;
}

.zone-rate-text {
  font-size: 12px;
  font-weight: 700;
  color: #ef4444;
  min-width: 42px;
  text-align: right;
}

.zone-count {
  font-size: 12px;
  color: #64748b;
  margin-left: auto;
}

/* ---------- 卡片网格 ---------- */
.fortress-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

/* ---------- 据点卡片：中性底色 + 左色条区分状态 ---------- */
.fortress-card {
  position: relative;
  background: var(--n-card-color, #ffffff);
  border-radius: 10px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  border-left-width: 4px;
  padding: 12px 14px 10px;
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

/* 状态色条：坚守=绿，击破=红 */
.fortress-card.is-alive {
  border-left-color: #10b981;
}
.fortress-card.is-defeated {
  border-left-color: #ef4444;
}

/* 击破卡片整体信息降饱和，视觉上"已经倒下" */
.fortress-card.is-defeated .member-name,
.fortress-card.is-defeated .member-power {
  opacity: 0.72;
}
.fortress-card.is-defeated .fortress-avatar {
  filter: grayscale(0.35);
  opacity: 0.85;
}

.fortress-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
}
.fortress-card.is-alive:hover {
  border-left-color: #059669;
  border-color: rgba(16, 185, 129, 0.5);
}
.fortress-card.is-defeated:hover {
  border-left-color: #dc2626;
  border-color: rgba(239, 68, 68, 0.5);
}

/* 镜像据点：背景斜纹 */
.fortress-card.is-mirror {
  background-image: repeating-linear-gradient(
      45deg,
      transparent,
      transparent 8px,
      rgba(240, 160, 32, 0.06) 8px,
      rgba(240, 160, 32, 0.06) 16px
  );
}

/* ---------- 镜像角标 ---------- */
.mirror-ribbon {
  position: absolute;
  top: 8px;
  right: -28px;
  transform: rotate(38deg);
  background: linear-gradient(90deg, #f59e0b, #f0a020);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  padding: 2px 30px;
  letter-spacing: 1px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
  z-index: 2;
  pointer-events: none;
}

/* ---------- 卡片头部：据点号 + 状态章 ---------- */
.card-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.slot-badge {
  font-size: 13px;
  font-weight: 800;
  color: #475569;
  background: rgba(100, 116, 139, 0.12);
  padding: 2px 8px;
  border-radius: 5px;
  letter-spacing: 0.3px;
}

.stamp {
  font-size: 11px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.5px;
}
.stamp-defeated {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.12);
  border: 1px dashed #ef4444;
}
.stamp-alive {
  color: #10b981;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid #10b981;
}

/* ---------- 卡片主体：头像 + 信息 ---------- */
.card-body {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.avatar-box {
  position: relative;
  flex-shrink: 0;
}

.fortress-avatar {
  transition: transform 0.2s ease;
}
.fortress-card:hover .fortress-avatar {
  transform: scale(1.04);
}

/* 红淬角标：移到头像右侧下沿，不遮挡头像主体 */
.red-quench-badge {
  position: absolute;
  bottom: -2px;
  right: -8px;
  font-size: 10px;
  font-weight: 800;
  background: linear-gradient(135deg, #ff4d4f, #d9363e);
  color: #fff;
  padding: 1px 5px;
  border-radius: 8px;
  border: 1px solid #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  line-height: 1.4;
}

.member-detail {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.member-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--n-text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 2px;
}

.member-power {
  font-size: 15px;
  font-weight: 800;
  color: #f59e0b;
  letter-spacing: 0.3px;
  margin-bottom: 4px;
  line-height: 1.2;
}

.member-meta {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* ---------- 卡片底部：统计 + 操作 ---------- */
.card-footer-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px dashed var(--n-border-color, #e2e8f0);
  padding-top: 8px;
  font-size: 12px;
}

.combat-stat-text {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #64748b;
}

.stat-cell b {
  font-weight: 800;
  color: #1e293b;
  font-size: 13px;
  margin-left: 2px;
}

.stat-cell.stat-danger b {
  color: #ef4444;
}

.stat-divider {
  color: #cbd5e1;
}

.card-action-hint {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: #3b82f6;
  font-weight: 700;
  transition: all 0.15s ease;
}

.card-action-hint .arrow {
  transition: transform 0.18s ease;
  display: inline-block;
}

.fortress-card:hover .card-action-hint {
  color: #1d4ed8;
}
.fortress-card:hover .card-action-hint .arrow {
  transform: translateX(3px);
}

/* ================= 视图 2：今日公会对战详细 (催刀督战) ================= */
.today-details-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.today-versus-score-banner {
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #1e293b 100%);
  border-radius: 12px;
  padding: 18px 24px;
  color: #fff;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
  gap: 14px;
}

.banner-sides-row {
  display: flex;
  align-items: center;
  width: 100%;
}

.side-score-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.side-score-box .club-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
}

.score-display {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.score-num {
  font-size: 38px;
  font-weight: 900;
  font-family: "DIN Alternate", "Arial Black", sans-serif;
}

.score-num.own-text {
  color: #10b981;
}

.score-num.oppo-text {
  color: #f43f5e;
}

.score-label {
  font-size: 13px;
  color: #94a3b8;
}

.combat-rate-display {
  display: flex;
  align-items: baseline;
  gap: 6px;
  background: rgba(255, 255, 255, 0.08);
  padding: 4px 12px;
  border-radius: 20px;
  margin: 2px 0;
}

.combat-rate-display .rate-num {
  font-size: 16px;
  font-weight: 800;
  color: #38bdf8;
}

.combat-rate-display.oppo-rate .rate-num {
  color: #fb7185;
}

.combat-rate-display .rate-label {
  font-size: 12px;
  color: #e2e8f0;
}

.combat-rate-display .rate-detail {
  font-size: 11px;
  color: #94a3b8;
}

.sub-stat {
  font-size: 12px;
  color: #cbd5e1;
}

.vs-divider {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 0 20px;
}

.vs-text-styled {
  font-size: 26px;
  font-weight: 900;
  font-style: italic;
  letter-spacing: 2px;
  color: #f59e0b;
}

.score-gap-badge {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: 12px;
}

.score-gap-badge.lead {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border: 1px solid #10b981;
}

.score-gap-badge.lag {
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  border: 1px solid #ef4444;
}

.combat-comparison-bar-container {
  width: 100%;
  background: rgba(0, 0, 0, 0.25);
  border-radius: 8px;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.comparison-bar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}

.bar-left-text {
  color: #38bdf8;
  font-weight: 700;
}

.bar-center-title {
  color: #cbd5e1;
  font-size: 11px;
}

.bar-right-text {
  color: #fb7185;
  font-weight: 700;
}

.comparison-progress-track {
  height: 8px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  overflow: hidden;
  display: flex;
}

.comparison-fill-left {
  background: linear-gradient(90deg, #38bdf8, #10b981);
  height: 100%;
  transition: width 0.4s ease;
}

.comparison-fill-right {
  background: linear-gradient(90deg, #f43f5e, #fb7185);
  height: 100%;
  margin-left: auto;
  transition: width 0.4s ease;
}

.attendance-control-panel {
  background: var(--n-card-color, #ffffff);
  border-radius: 10px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  padding: 14px 18px;
}

.attendance-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 8px;
}

.att-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.att-icon {
  color: #f59e0b;
  font-size: 20px;
}

.att-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--n-text-color);
}

.attendance-body .unattacked-preview-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.box-label {
  font-size: 13px;
  font-weight: 600;
  color: #d97706;
}

.box-label.error-label {
  color: #ef4444;
}

.box-label.warning-label {
  color: #d97706;
}

.unattacked-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.member-reminder-tag {
  cursor: pointer;
  transition: transform 0.15s;
}

.member-reminder-tag:hover {
  transform: scale(1.05);
}

.table-card {
  background: var(--n-card-color, #ffffff);
  border-radius: 10px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  padding: 14px 16px;
}

.table-header-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 15px;
  font-weight: 700;
  color: var(--n-text-color);
  margin-bottom: 12px;
}

.table-header-title .header-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.table-header-title .sub-hint {
  font-size: 12px;
  color: #64748b;
  font-weight: normal;
}

.table-header-title .header-right-sort {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: normal;
  color: #64748b;
}

/* ================= 视图 3：当周全员战绩 & 排位天梯 ================= */
.week-roster-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.group-rank-section {
  background: var(--n-card-color, #ffffff);
  border-radius: 10px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  padding: 14px 18px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--n-text-color);
  margin-bottom: 14px;
}

.group-rank-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.group-rank-card {
  border-radius: 8px;
  padding: 12px 14px;
  border: 1px solid var(--n-border-color, #e2e8f0);
  background: rgba(0, 0, 0, 0.02);
  display: flex;
  flex-direction: column;
  gap: 6px;
  position: relative;
  transition: all 0.2s;
}

.group-rank-card.is-own-club {
  border: 2px solid #10b981;
  background: rgba(16, 185, 129, 0.04);
}

.group-rank-card.rank-1 {
  border-left: 4px solid #f59e0b;
}

.group-rank-card.rank-2 {
  border-left: 4px solid #94a3b8;
}

.group-rank-card.rank-3 {
  border-left: 4px solid #b45309;
}

.rank-badge-num {
  font-size: 12px;
  font-weight: 700;
  color: #64748b;
}

.club-main-info .club-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.club-main-info .club-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--n-text-color);
}

.club-main-info .server-tag {
  font-size: 11px;
  color: #94a3b8;
}

.club-rank-score {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: 4px;
}

.club-rank-score .score-val {
  font-size: 22px;
  font-weight: 800;
  color: #6366f1;
}

.club-rank-score .score-unit {
  font-size: 12px;
  color: #94a3b8;
}

/* 布阵大表分区标题头（复用 zone-header 结构但无 progress） */
.zone-section {
  margin-bottom: 18px;
}

.lineup-zone-table :deep(.n-data-table-th) {
  font-size: 12px;
  padding: 6px 8px;
}

.lineup-zone-table :deep(.n-data-table-td) {
  padding: 5px 8px;
}

:deep(.cell-node) {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
}

/* 精简布阵：武将小头像一排（参照对手列表 cell-formation） */
:deep(.cell-formation) {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
}

:deep(.cell-hero) {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--n-border-color, #e2e8f0);
  flex-shrink: 0;
  display: block;
}

:deep(.cell-hero-ph) {
  background: rgba(0, 0, 0, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #64748b;
}

/* 布阵大表宠物列：图标 + 名称（按品质着色） */
:deep(.cell-pet) {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

:deep(.cell-pet-icon) {
  width: 22px;
  height: 22px;
  object-fit: contain;
  flex-shrink: 0;
}

:deep(.cell-pet-name) {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
</style>