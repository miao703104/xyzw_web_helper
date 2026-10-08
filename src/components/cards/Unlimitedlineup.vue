<template>
  <MyCard class="lineup-saver" :statusClass="{ active: state.isRunning }">
    <template #icon>
      <img
        src="/icons/Ob7pyorzmHiJcbab2c25af264d0758b527bc1b61cc3b.png"
        alt="阵容图标"
      />
    </template>
    <template #title>
      <h3>阵容助手</h3>
      <p>保存阵容、快速切换</p>
    </template>
    <template #badge>
      <span>{{ state.isRunning ? "运行中" : "已停止" }}</span>
    </template>
    <template #default>
      <div class="lineup-container">
        <div class="toolbar">
          <n-button
            type="primary"
            size="small"
            @click="refreshTeamInfo"
            :loading="loading"
          >
            刷新数据
          </n-button>
          <n-button
            size="small"
            @click="saveCurrentLineup"
            :disabled="editingHeroes.length === 0"
          >
            保存阵容
          </n-button>
          <n-button
            type="success"
            size="small"
            @click="openAddHeroModal"
            :disabled="editingHeroes.length >= 5"
          >
            上阵英雄
          </n-button>
          <n-button
            type="info"
            size="small"
            @click="savedLineupsModalVisible = true"
          >
            已保存阵容 ({{ savedLineups.length }})
          </n-button>
        </div>

        <div v-if="lineupProgress.active" class="lineup-progress">
          <div class="lineup-progress-head">
            <span class="lineup-progress-stage">
              {{ lineupProgress.title }} · {{ lineupProgress.stage }}
              <em v-if="lineupProgress.note" class="lineup-progress-note">
                {{ lineupProgress.note }}
              </em>
            </span>
            <span class="lineup-progress-percent">
              {{ Math.round(lineupProgress.percent) }}%
            </span>
          </div>
          <n-progress
            type="line"
            :percentage="lineupProgress.percent"
            :height="6"
            :border-radius="3"
            :fill-border-radius="3"
            :show-indicator="false"
            processing
          />
        </div>

        <div class="quick-switch-section">
          <h4>阵容槽位</h4>
          <div class="team-selector">
            <n-button
              v-for="teamId in availableTeams"
              :key="teamId"
              :type="currentTeamId === teamId ? 'primary' : 'default'"
              size="small"
              @click="switchTeam(teamId)"
              :loading="switchingTeamId === teamId"
            >
              阵容{{ teamId }}
            </n-button>
          </div>
        </div>

        <div class="current-team-section" v-if="currentTeamInfo">
          <h4>
            编辑阵容 (阵容槽位{{ currentTeamId }})
            <span class="drag-tip">拖拽调整站位</span>
          </h4>
          <div class="heroes-grid">
            <div
              v-for="(hero, index) in editingHeroes"
              :key="hero.heroId + '-' + hero.position"
              class="hero-item"
              :class="{
                dragging: draggedHeroId === hero.heroId,
                'drag-over': dragOverPosition === hero.position,
              }"
              draggable="true"
              @dragstart="onDragStart($event, hero)"
              @dragend="onDragEnd"
              @dragover.prevent="onDragOver($event, hero)"
              @dragleave="onDragLeave"
              @drop="onDrop($event, hero)"
            >
              <div class="hero-position">{{ hero.position + 1 }}</div>
              <div class="hero-left" @click="showHeroRefineModal(hero)">
                <div class="hero-avatar">
                  <img
                    v-if="getHeroAvatar(hero.heroId)"
                    :src="getHeroAvatar(hero.heroId)"
                    :alt="getHeroName(hero.heroId)"
                  />
                  <div v-else class="hero-placeholder">
                    {{ getHeroName(hero.heroId)?.substring(0, 2) || "?" }}
                  </div>
                </div>
                <div class="hero-avatar-info">
                  <div class="hero-name-small-inline">
                    {{ getHeroName(hero.heroId) || `武将${hero.heroId}` }}
                  </div>
                  <div class="hero-level-small-inline" v-if="hero.level">
                    Lv.{{ hero.level }}
                  </div>
                </div>
              </div>
              <div class="hero-info" @click="showHeroRefineModal(hero)">
                <div class="hero-fish" v-if="getFishInfo(hero.artifactId)">
                  {{ getFishInfo(hero.artifactId).name }}
                  <span
                    v-if="getPearlSkillNameByArtifactId(hero.artifactId)"
                    class="hero-fish-skill-inline"
                  >
                    {{ getPearlSkillNameByArtifactId(hero.artifactId) }}
                  </span>
                  <span
                    v-if="getSlotColorsByArtifactId(hero.artifactId)"
                    class="hero-fish-slots-inline"
                  >
                    <span
                      v-for="(color, idx) in getSlotColorsByArtifactId(
                        hero.artifactId,
                      )"
                      :key="idx"
                      class="slot-dot-small"
                      :style="{ backgroundColor: color }"
                    ></span>
                  </span>
                </div>
                <div class="hero-stats" v-if="hero.power">
                  <div class="stat-row">
                    <span class="stat-power"
                      >战力{{ formatPower(hero.power) }}</span
                    >
                    <span class="stat-speed" v-if="hero.speed"
                      >速度{{ hero.speed }}</span
                    >
                  </div>
                  <div class="stat-row">
                    <span class="stat-attack" v-if="hero.attack"
                      >攻击{{ formatPower(hero.attack) }}</span
                    >
                    <span class="stat-hp" v-if="hero.hp"
                      >血量{{ formatPower(hero.hp) }}</span
                    >
                  </div>
                </div>
              </div>
              <div class="hero-actions">
                <n-button
                  class="exchange-btn"
                  size="tiny"
                  type="warning"
                  @click.stop="openExchangeModal(hero)"
                >
                  更换
                </n-button>
                <n-button
                  class="remove-btn"
                  size="tiny"
                  type="error"
                  @click.stop="removeHero(hero)"
                >
                  下阵
                </n-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <n-modal
        v-model:show="savedLineupsModalVisible"
        preset="card"
        title="已保存的阵容"
        style="width: 900px; max-width: 90vw"
        :bordered="false"
      >
        <div v-if="savedLineups.length === 0" class="empty-tip">
          暂无保存的阵容，点击"保存阵容"开始使用
        </div>
        <div v-else class="saved-lineups-modal-content">
          <div v-if="lineupProgress.active" class="lineup-progress">
            <div class="lineup-progress-head">
              <span class="lineup-progress-stage">
                {{ lineupProgress.title }} · {{ lineupProgress.stage }}
                <em v-if="lineupProgress.note" class="lineup-progress-note">
                  {{ lineupProgress.note }}
                </em>
              </span>
              <span class="lineup-progress-percent">
                {{ Math.round(lineupProgress.percent) }}%
              </span>
            </div>
            <n-progress
              type="line"
              :percentage="lineupProgress.percent"
              :height="6"
              :border-radius="3"
              :fill-border-radius="3"
              :show-indicator="false"
              processing
            />
          </div>
          <div class="team-tabs">
            <div class="team-tabs-left">
              <div
                v-for="teamId in availableTeams"
                :key="teamId"
                class="team-tab"
                :class="{ active: selectedTeamTab === teamId }"
                @click="selectedTeamTab = teamId"
              >
                槽位{{ teamId }}
                <span class="tab-count"
                  >({{ getLineupsByTeamId(teamId).length }})</span
                >
              </div>
            </div>
            <div class="team-tabs-right">
              <n-button size="tiny" @click="exportLineups"> 导出 </n-button>
              <n-upload
                :show-file-list="false"
                :custom-request="importLineups"
                accept=".json"
              >
                <n-button size="tiny">导入</n-button>
              </n-upload>
            </div>
          </div>
          <div class="lineups-list">
            <div
              v-for="(lineup, index) in getLineupsByTeamId(selectedTeamTab)"
              :key="index"
              class="lineup-card"
            >
              <div class="lineup-title-bar" @click="toggleLineupExpand(lineup)">
                <div class="lineup-title-left">
                  <span class="expand-icon">{{
                    expandedLineup === lineup ? "▼" : "▶"
                  }}</span>
                  <span class="lineup-name">{{ lineup.name }}</span>
                  <span
                    v-if="
                      lineup.weaponId !== undefined && lineup.weaponId !== null
                    "
                    class="lineup-weapon-tag"
                  >
                    {{ weapon[lineup.weaponId] || lineup.weaponId }}
                  </span>
                  <span class="lineup-time">{{
                    formatTime(lineup.savedAt)
                  }}</span>
                </div>
                <div class="lineup-quick-actions">
                  <n-button
                    size="tiny"
                    @click.stop="renameLineup(savedLineups.indexOf(lineup))"
                  >
                    重命名
                  </n-button>
                  <n-button
                    size="tiny"
                    @click.stop="showTechModal(lineup)"
                    :disabled="
                      !lineup.legionResearch ||
                      Object.keys(lineup.legionResearch).length === 0
                    "
                  >
                    科技
                  </n-button>
                  <n-button
                    type="error"
                    size="tiny"
                    @click.stop="deleteLineup(savedLineups.indexOf(lineup))"
                  >
                    删除
                  </n-button>
                  <n-button
                    type="primary"
                    size="tiny"
                    @click.stop="
                      applyLineup(lineup);
                      savedLineupsModalVisible = false;
                    "
                    :loading="lineup.applying"
                    :disabled="lineup.teamId !== currentTeamId"
                  >
                    应用
                  </n-button>
                </div>
              </div>
              <div v-if="expandedLineup === lineup" class="lineup-detail">
                <div class="lineup-heroes-row">
                  <div
                    v-for="(hero, hIdx) in lineup.heroes"
                    :key="hIdx"
                    class="lineup-hero-card"
                  >
                    <img
                      v-if="getHeroAvatar(hero.heroId)"
                      :src="getHeroAvatar(hero.heroId)"
                      class="hero-avatar"
                    />
                    <div v-else class="hero-avatar-placeholder">
                      {{ getHeroName(hero.heroId)?.[0] || "?" }}
                    </div>
                    <div class="hero-info-small">
                      <div class="hero-header-small">
                        <div class="hero-name-small">
                          {{ getHeroName(hero.heroId) || `武将${hero.heroId}` }}
                        </div>
                        <div v-if="hero.level" class="hero-level-small">
                          Lv.{{ formatLevel(hero.level) }}
                        </div>
                      </div>
                      <div v-if="hero.fishId" class="hero-fish-info">
                        <div class="hero-fish-row">
                          <span class="hero-fish-name">
                            {{ getFishNameById(hero.fishId) }}
                            <span
                              v-if="hero.skillId"
                              class="hero-fish-skill-name"
                            >
                              {{ getPearlSkillNameById(hero.skillId) }}
                            </span>
                          </span>
                          <div
                            v-if="getSlotColors(hero.slotMap)"
                            class="hero-fish-slots"
                          >
                            <span
                              v-for="(color, idx) in getSlotColors(
                                hero.slotMap,
                              )"
                              :key="idx"
                              class="slot-dot"
                              :style="{ backgroundColor: color }"
                            ></span>
                          </div>
                        </div>
                      </div>
                      <div v-if="hero.power" class="hero-stats-small">
                        <div class="stat-row-small">
                          <span class="stat-power"
                            >战力{{ formatPower(hero.power) }}</span
                          >
                          <span class="stat-speed" v-if="hero.speed"
                            >速度{{ hero.speed }}</span
                          >
                        </div>
                        <div class="stat-row-small">
                          <span class="stat-attack" v-if="hero.attack"
                            >攻击{{ formatPower(hero.attack) }}</span
                          >
                          <span class="stat-hp" v-if="hero.hp"
                            >血量{{ formatPower(hero.hp) }}</span
                          >
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div
              v-if="getLineupsByTeamId(selectedTeamTab).length === 0"
              class="no-lineup-tip"
            >
              暂无保存的阵容
            </div>
          </div>
        </div>
      </n-modal>

      <n-modal
        v-model:show="techModalVisible"
        preset="card"
        title="俱乐部科技"
        style="width: 700px; max-width: 90vw"
        :bordered="false"
      >
        <div v-if="selectedTechData" class="tech-modal-content">
          <div
            v-for="type in [1, 2, 3, 4, 5, 6]"
            :key="type"
            class="tech-type-section"
          >
            <div class="tech-type-header">
              {{ LEGION_TECH_TYPE_NAME[type] }}
            </div>
            <div class="tech-items">
              <div
                v-for="techId in LEGION_TECH_TYPE_MAP[type]"
                :key="techId"
                class="tech-item"
              >
                <span class="tech-name">{{ LEGION_TECH_NAME[techId] }}</span>
                <span class="tech-level">
                  {{ selectedTechData[techId] || 0 }}/{{
                    LEGION_TECH_MAX_LEVEL[techId]
                  }}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="no-tech-data">暂无科技数据</div>
      </n-modal>

      <n-modal
        v-model:show="refineModalVisible"
        preset="card"
        :title="refineModalTitle"
        style="width: 600px; max-width: 90vw"
        :bordered="false"
      >
        <n-spin :show="refineModalLoading">
          <div v-if="selectedHeroEquipment" class="refine-modal-content">
            <div
              v-for="partId in [1, 2, 3, 4]"
              :key="partId"
              class="equip-refine-section"
            >
              <div class="equip-header">
                <span class="equip-name">{{ partMap[partId] }}</span>
                <span class="equip-level">
                  Lv.{{ selectedHeroEquipment[partId]?.level || 0 }}
                </span>
                <span class="equip-bonus" v-if="selectedHeroEquipment[partId]">
                  +{{ getEquipBonus(partId) }}
                  {{ partId === 1 ? "攻击" : partId === 3 ? "防御" : "血量" }}
                </span>
              </div>
              <div class="slots-container">
                <div
                  v-for="slot in getEquipSlots(partId)"
                  :key="slot.id"
                  class="slot-item"
                  :class="{
                    locked: slot.isLocked,
                    [`color-${slot.colorId}`]: slot.colorId > 0,
                  }"
                >
                  <span class="slot-label">孔{{ slot.id }}</span>
                  <div v-if="slot.attrId" class="slot-attr">
                    <span class="attr-name">{{
                      getAttrName(slot.attrId)
                    }}</span>
                    <span class="attr-value">+{{ slot.attrNum }}%</span>
                  </div>
                  <div v-else class="slot-empty">未淬炼</div>
                  <n-tag v-if="slot.isLocked" size="small" type="warning"
                    >锁定</n-tag
                  >
                </div>
              </div>
            </div>
          </div>
          <div v-else class="no-equipment">暂无装备数据</div>
        </n-spin>
      </n-modal>

      <n-modal
        v-model:show="exchangeModalVisible"
        preset="card"
        :title="exchangeMode === 'add' ? '上阵英雄' : '更换武将'"
        style="width: 700px; max-width: 90vw"
        :bordered="false"
      >
        <div class="exchange-modal-content">
          <div v-if="exchangeMode === 'exchange'" class="current-hero-info">
            <span>当前武将：</span>
            <n-tag type="primary" size="large">
              {{
                getHeroName(exchangeHero?.heroId) ||
                `武将${exchangeHero?.heroId}`
              }}
            </n-tag>
          </div>
          <div v-else class="current-hero-info">
            <span>上阵位置：</span>
            <n-tag type="success" size="large">
              位置 {{ getFirstEmptySlot() + 1 }}
            </n-tag>
          </div>
          <n-input
            v-model:value="heroSearchKeyword"
            placeholder="搜索武将名称..."
            clearable
            style="margin-bottom: 12px"
          />
          <div class="hero-filter-section">
            <div class="filter-label">品质：</div>
            <div class="filter-tags">
              <n-tag
                v-for="q in heroQualities"
                :key="q"
                :type="selectedQuality === q ? 'primary' : 'default'"
                :bordered="false"
                style="cursor: pointer; margin-right: 8px"
                @click="selectedQuality = selectedQuality === q ? '全部' : q"
              >
                {{ q }}
              </n-tag>
            </div>
          </div>
          <div class="hero-filter-section">
            <div class="filter-label">国家：</div>
            <div class="filter-tags">
              <n-tag
                v-for="t in heroCountries"
                :key="t"
                :type="selectedCountry === t ? 'primary' : 'default'"
                :bordered="false"
                style="cursor: pointer; margin-right: 8px"
                @click="selectedCountry = selectedCountry === t ? '全部' : t"
              >
                {{ t }}
              </n-tag>
            </div>
          </div>
          <n-spin :show="exchangeLoading">
            <div class="hero-select-grid">
              <div
                v-for="hero in filteredHeroList"
                :key="hero.id"
                class="hero-select-item"
                :class="{
                  selected: exchangeTargetHeroId === hero.id,
                  'quality-red': hero.quality === '红将',
                  'quality-orange': hero.quality === '橙将',
                  'quality-purple': hero.quality === '紫将',
                }"
                @click="selectExchangeHero(hero)"
              >
                <div class="hero-select-avatar">
                  <img v-if="hero.avatar" :src="hero.avatar" :alt="hero.name" />
                  <div v-else class="hero-placeholder">
                    {{ hero.name?.substring(0, 2) || "?" }}
                  </div>
                </div>
                <div class="hero-select-name">{{ hero.name }}</div>
                <div class="hero-select-tags">
                  <n-tag
                    size="small"
                    :bordered="false"
                    :type="
                      hero.quality === '红将'
                        ? 'error'
                        : hero.quality === '橙将'
                          ? 'warning'
                          : hero.quality === '紫将'
                            ? 'info'
                            : 'default'
                    "
                  >
                    {{ hero.quality }}
                  </n-tag>
                  <n-tag size="small" :bordered="false" type="default">
                    {{ hero.type }}
                  </n-tag>
                </div>
              </div>
            </div>
          </n-spin>
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px">
            <n-button @click="exchangeModalVisible = false">取消</n-button>
            <n-button
              type="primary"
              @click="confirmHeroAction"
              :loading="exchangeLoading"
              :disabled="!exchangeTargetHeroId"
            >
              {{ exchangeMode === "add" ? "确认上阵" : "确认更换" }}
            </n-button>
          </div>
        </template>
      </n-modal>
    </template>
  </MyCard>
</template>

<script setup>
import { ref, computed, onMounted, watch, h } from "vue";
import { useMessage, useDialog, NInput } from "naive-ui";
import { useTokenStore } from "@/stores/tokenStore";
import MyCard from "../Common/MyCard.vue";
import {
  HERO_DICT,
  FishMap,
  PearlMap,
  LEGION_TECH_MAX_LEVEL,
  LEGION_TECH_TYPE_MAP,
  LEGION_TECH_RESET_TYPE_MAP,
  LEGION_TECH_TYPE_NAME,
  LEGION_TECH_NAME,
  getTechType,
  weapon,
  color,
} from "@/utils/HeroList.js";

const tokenStore = useTokenStore();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const switchingTeamId = ref(null);
const currentTeamId = ref(1);
const availableTeams = ref([1, 2, 3, 4, 5, 6]);
const currentTeamInfo = ref(null);
const presetTeamData = ref(null);
const savedLineups = ref([]);
const allHeroesData = ref({});
const roleHeroesData = ref({});
const editingTeamHeroes = ref({});
const artifactBooks = ref({});
const pearlMap = ref({});
let lastRefreshTime = 0;
const REFRESH_DEBOUNCE = 3000;
// 每条命令都是 await 到服务端响应才继续，delay 只当轻度限速用。
const COMMAND_DELAY = 200;
// 连续同类命令（武将逐段升级、科技逐级研究）的起步间隔。
// 这个值不是越小越快：xyzwWebSocket 的发送队列是 setInterval 50ms 出一条的串行队列，
// 并发发多条并不能提速，只会把队列灌满、以 20 条/秒往外喷。
// 实测：间隔 60ms 时满屏 200400「操作太快」；提到 300ms 仍然中途被限流，
// 而且惩罚会升级——服务端直接发 conn timeout 把连接掀了（1006 异常断开），
// 后面每条命令只能白等 8s 超时。t1 的 500ms 是多次跑下来从未被限流的值，别再往下探。
const STEP_DELAY = 500;
// 被限流后间隔最多拉到这么长；后面顺利了再逐次收回 STEP_DELAY
const STEP_DELAY_MAX = 3000;
// 第一次撞上 200400 就直接冷却这么久。限流的惩罚是一个持续窗口，
// 窗口里小步试探着重发只会让惩罚升级（实测最严重那次直接 conn timeout 掀掉连接）
const RATE_LIMIT_COOLDOWN = 2000;
// 整轮应用阵容共用一份限速状态：限流是账号级的，
// 等级阶段被限了，科技阶段就该接着用慢速起步，而不是各自从头再来
const rateState = { interval: STEP_DELAY };

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 200400「操作太快」是服务端明确拒绝，命令一定没生效，重发同一条是安全的。
 * 超时（请求超时: xxx）不一样——命令可能已经生效，重发会叠加，所以只有前者才重试。
 */
const isRateLimited = (err) => /200400|操作太快/.test(err?.message || "");

/**
 * 连接还在不在。断了就得立刻停手：
 * xyzwWebSocket 断线后 send 不会立刻失败，而是把包塞进已经停摆的队列，
 * 每条都要白等满 8s 超时——科技阶段几百条命令能这么耗掉几十分钟，
 * 而且跑完还会报「阵容已应用」骗人。
 */
const isTokenAlive = (tokenId) =>
  tokenStore.getWebSocketStatus(tokenId) === "connected";

/**
 * 发一条「连续重复」的写命令，自带限流退避，返回时间隔已经等掉了。
 *
 * 撞上 200400 就冷却 RATE_LIMIT_COOLDOWN 再重发同一条（最多 2 次），
 * 连续成功则慢慢把间隔收回 STEP_DELAY。
 * 只重试 2 次是刻意的：重发本身也算请求，在惩罚窗口里连着顶上去，
 * 服务端会从「回 200400」升级成「直接断连」，那就一条都做不完了。
 */
const sendThrottled = async (tokenId, cmd, params) => {
  for (let attempt = 0; ; attempt++) {
    if (!isTokenAlive(tokenId)) throw new Error("连接已断开");
    try {
      const result = await tokenStore.sendMessageWithPromise(
        tokenId,
        cmd,
        params,
        8000,
      );
      if (rateState.interval > STEP_DELAY) {
        rateState.interval = Math.max(
          STEP_DELAY,
          Math.round(rateState.interval * 0.85),
        );
      }
      await delay(rateState.interval);
      return result;
    } catch (err) {
      // 断线也会表现成超时，必须先分出来：这种情况重发只是再白等 8s
      if (!isTokenAlive(tokenId)) throw new Error("连接已断开");
      if (!isRateLimited(err) || attempt >= 2) throw err;
      rateState.interval = Math.min(
        STEP_DELAY_MAX,
        Math.max(RATE_LIMIT_COOLDOWN, rateState.interval * 2),
      );
      console.warn(
        `⏳ ${cmd} 被限流，冷却 ${rateState.interval}ms 后重发（第 ${
          attempt + 1
        } 次）`,
      );
      await delay(rateState.interval);
    }
  }
};

// 分阶段耗时统计，便于定位「切换阵容慢」到底慢在哪一步
const createStageTimer = (label) => {
  const startedAt = Date.now();
  let lastAt = startedAt;
  const stages = [];
  return {
    mark(name) {
      const now = Date.now();
      stages.push(`${name} ${now - lastAt}ms`);
      lastAt = now;
    },
    done() {
      const total = Date.now() - startedAt;
      console.log(
        `⏱️ [${label}] 总耗时 ${(total / 1000).toFixed(1)}s :: ${stages.join(" → ")}`,
      );
      return total;
    },
  };
};

// ===== 应用/切换阵容的进度（界面进度条）=====
const APPLY_PROGRESS_STAGES = [
  "读取最新数据",
  "附件归位",
  "站位调整",
  "等级调整",
  "鱼灵鱼珠",
  "科技同步",
  "收尾刷新",
];
const SWITCH_PROGRESS_STAGES = ["启用槽位", "读取阵容数据"];
const lineupProgress = ref({
  active: false,
  title: "",
  stage: "",
  note: "",
  percent: 0,
});
let progressStages = null;

const beginLineupProgress = (title, stages) => {
  progressStages = stages;
  lineupProgress.value = {
    active: true,
    title,
    stage: "准备中",
    note: "",
    percent: 0,
  };
};

/**
 * 进入某个阶段并按阶段内完成比例（0~1）刷新进度
 * @param note 阶段内的补充说明，比如科技阶段的「128/440 条 · 约 3 分 40 秒」。
 *             科技阶段动辄几百条命令、要跑几分钟，没有计数看着就像卡死了
 */
const markLineupProgress = (stage, ratio = 0, note = "") => {
  if (!progressStages) return;
  const index = progressStages.indexOf(stage);
  if (index < 0) return;
  const unit = 100 / progressStages.length;
  const percent = Math.min(
    99,
    (index + Math.max(0, Math.min(1, ratio))) * unit,
  );
  lineupProgress.value = {
    ...lineupProgress.value,
    stage,
    note,
    percent: Math.max(lineupProgress.value.percent, percent),
  };
};

const finishLineupProgress = () => {
  if (!progressStages) return;
  progressStages = null;
  lineupProgress.value = {
    ...lineupProgress.value,
    stage: "完成",
    note: "",
    percent: 100,
  };
  // 停一下让用户看到 100%；期间若已开始新一轮流程，不要把新进度关掉
  setTimeout(() => {
    if (!progressStages) {
      lineupProgress.value = { ...lineupProgress.value, active: false };
    }
  }, 1200);
};

const formatPower = (power) => {
  if (!power) return "0";
  if (power >= 100000000) {
    return (power / 100000000).toFixed(2) + "亿";
  }
  if (power >= 10000) {
    return (power / 10000).toFixed(2) + "万";
  }
  return power.toString();
};

const generateLineupId = () => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const state = ref({
  isRunning: false,
});

const refineModalVisible = ref(false);
const refineModalLoading = ref(false);
const refineModalTitle = ref("");
const selectedHeroEquipment = ref(null);

const exchangeModalVisible = ref(false);
const exchangeLoading = ref(false);
const exchangeMode = ref("exchange");
const exchangeHero = ref(null);
const exchangeTargetHeroId = ref(null);
const heroSearchKeyword = ref("");
const selectedQuality = ref("全部");
const selectedCountry = ref("全部");
const savedLineupsModalVisible = ref(false);
const selectedTeamTab = ref(1);
const expandedLineup = ref(null);
const techModalVisible = ref(false);
const selectedTechData = ref(null);

const draggedHeroId = ref(null);
const dragOverPosition = ref(null);

const STORAGE_KEY = "saved_lineups";

/**
 * 把军团科技同步到阵容记录的目标等级
 * @param onProgress 进度回调 (ratio 0~1, note 文本)
 * @param initialResearch 已经读到的 legionResearch。应用阵容前面已经读过一次角色数据，
 *                        而站位/等级/鱼灵那些命令都不会改科技，传进来就省一次 role_getroleinfo
 *                        （这是整套流程里最重的请求）
 */
const syncLegionResearch = async (
  tokenId,
  targetResearch,
  onProgress,
  initialResearch = null,
) => {
  if (!targetResearch || Object.keys(targetResearch).length === 0) {
    return { success: true, message: "无科技数据需要同步" };
  }

  const send = (cmd, params) =>
    tokenStore.sendMessageWithPromise(tokenId, cmd, params, 8000);
  const readResearch = async () => {
    const roleInfo = await send("role_getroleinfo");
    const role = roleInfo?.role || roleInfo;
    return role?.legionResearch || {};
  };

  let currentResearch =
    initialResearch && Object.keys(initialResearch).length > 0
      ? initialResearch
      : await readResearch();

  const typesToReset = new Set();
  const typesToResetResearch = new Set();

  for (const type of [1, 2, 3, 4, 5, 6]) {
    const techIds = LEGION_TECH_RESET_TYPE_MAP[type];
    for (const techId of techIds) {
      const currentLevel = currentResearch[techId] || 0;
      const targetLevel = targetResearch[techId] || 0;
      // 只有「当前高于目标」才需要重置。游戏没有降低单项科技的命令，
      // 要降就只能整组洗掉重来，而整组重来意味着这一组 14 项全部从 0 补到目标
      // （单项最高 60 级，一组最多 440 条命令）——这就是科技阶段慢的大头。
      // 如果这一组全都只是「低于目标」，直接补差值就行，
      // 重置反而把已经研究好的部分白洗掉；退款的研究点本来也是要再花出去的，净收益为零。
      if (currentLevel > targetLevel) {
        typesToResetResearch.add(type);
        break;
      }
    }
    const techIds2 = LEGION_TECH_TYPE_MAP[type];
    for (const techId of techIds2) {
      const currentLevel = currentResearch[techId] || 0;
      const targetLevel = targetResearch[techId] || 0;
      if (
        currentLevel !== targetLevel &&
        (currentLevel > 0 || targetLevel > 0)
      ) {
        typesToReset.add(type);
        break;
      }
    }
  }

  if (typesToResetResearch.size === 0 && typesToReset.size === 0) {
    return { success: true, message: "科技配置已匹配，无需调整" };
  }

  const errors = [];

  if (typesToResetResearch.size > 0) {
    // 重置是这一步真正的时间大头：洗掉一组意味着这一组 14 项全部从 0 重新研究，
    // 一项最高 60 级，一组最多 440 条命令。先把它打在日志里，跑得慢能一眼看出原因
    console.log(
      `🔬 科技需要整组重置的类型: ${[
        ...typesToResetResearch,
      ].join(", ")}（重置后这一组要从 0 重新研究，命令数最多）`,
    );
  }

  for (const type of typesToResetResearch) {
    try {
      await send("legion_resetresearch", { advanced: false, type });
    } catch (err) {
      errors.push(`重置科技类型 ${type} 失败：${err.message}`);
    }
    await delay(COMMAND_DELAY);
  }
  // 重置后等级已经变了，不重读就会算错差值
  if (typesToResetResearch.size > 0) {
    currentResearch = await readResearch();
  }

  // 先把命令清单算出来：既知道总量（进度条用），也能一眼看出这轮要发多少条
  const commands = [];
  // 一键满级的项（各 1 条）
  const oneShot = [];
  // 只能逐级的项：科技名(当前→目标/表内满级) N 条
  const stepByStep = [];
  // 已经在目标等级及以上、一条都不用发的项
  let skipped = 0;

  for (const type of [...typesToReset].sort((a, b) => a - b)) {
    for (const techId of LEGION_TECH_TYPE_MAP[type]) {
      const targetLevel = targetResearch[techId] || 0;
      if (targetLevel <= 0) continue;

      const currentLevel = currentResearch[techId] || 0;
      const maxLevel = LEGION_TECH_MAX_LEVEL[techId];

      // 已经到位就整项跳过。原来这里不判，已满级的项还会白补一条 isMax
      if (currentLevel >= targetLevel) {
        skipped++;
        continue;
      }

      // 目标就是满级 → 一条 isMax 直接拉满，这就是游戏里的「一键研究」
      if (targetLevel >= maxLevel) {
        commands.push({ isMax: true, researchId: techId });
        oneShot.push(LEGION_TECH_NAME[techId] || techId);
        continue;
      }

      // 目标低于满级就不能用 isMax：一键会直接顶到满级，超过阵容记录的目标值。
      // 只能逐级补差值（原来不管当前几级都发 targetLevel 条，会把没重置的科技顶过头）
      const need = targetLevel - currentLevel;
      for (let i = 0; i < need; i++) {
        commands.push({ isMax: false, researchId: techId });
      }
      stepByStep.push(
        `${LEGION_TECH_NAME[techId] || techId}(${currentLevel}→${targetLevel}/满级表${maxLevel}) ${need} 条`,
      );
    }
  }

  if (commands.length === 0) {
    return { success: true, message: "科技配置已匹配，无需调整" };
  }

  // 科技没有「一次研究 N 级」的参数（不像 hero_heroupgradelevel 的 upgradeNum），
  // 除了 isMax 一键满级之外，一级就是一条 legion_research；
  // 间隔又只能停在服务端不限流的 500ms 上。所以这一段多久完全由命令数决定，
  // 先把构成打出来：能看出多少项吃到了一键、剩下是谁在拖时间
  console.log(
    `🔬 科技清单：一键满级 ${oneShot.length} 项（各 1 条）+ 逐级研究 ${
      commands.length - oneShot.length
    } 条，共 ${commands.length} 条；已达标跳过 ${skipped} 项`,
  );
  if (oneShot.length > 0) {
    console.log(`🔬 走一键满级的：${oneShot.join("、")}`);
  }
  if (stepByStep.length > 0) {
    console.log(`🔬 只能逐级的：${stepByStep.join("；")}`);
    // 这一行是专门用来核对 LEGION_TECH_MAX_LEVEL 准不准的：
    // 表里的满级如果比游戏实际满级高，阵容记录的目标值就永远够不到 isMax 分支，
    // 一个本该 1 条一键搞定的项会被拆成几十条逐级研究，科技阶段就是这么慢下去的
    console.warn(
      `💡 上面「目标值」如果其实就是游戏里的满级，说明 HeroList.js 的 LEGION_TECH_MAX_LEVEL 记高了：` +
        `把它改成真实满级，这些项就从几十条变成 1 条一键满级`,
    );
  }

  const etaSec = Math.round((commands.length * rateState.interval) / 1000);
  const etaText = `${Math.floor(etaSec / 60)} 分 ${etaSec % 60} 秒`;
  console.log(
    `🔬 科技同步：本轮 ${commands.length} 条研究命令，按 ${rateState.interval}ms/条 约需 ${etaText}`,
  );
  onProgress?.(
    0,
    `0/${commands.length} 条（一键 ${oneShot.length} 项）· 约 ${etaText}`,
  );

  // 严格串行。同一 type 内部「逐级研究」本来就有先后，不同 type 之间看着互不相干，
  // 但发送队列是 50ms 一条的串行队列，并发只是把队列灌满、把速率顶到服务端限流线上
  let sent = 0;
  let consecutiveFailures = 0;
  for (const params of commands) {
    // 连接断了就停：否则剩下每条都要白等 8s 超时，而且会把未完成报成已完成
    if (!isTokenAlive(tokenId)) {
      errors.push(
        `连接已断开，科技同步在第 ${sent}/${commands.length} 条后中断`,
      );
      break;
    }
    // 连续失败大多是研究点/材料不够，继续发只是白等
    if (consecutiveFailures >= 5) {
      errors.push(
        `科技连续 ${consecutiveFailures} 次研究失败，已跳过剩余 ${
          commands.length - sent
        } 条`,
      );
      break;
    }
    try {
      await sendThrottled(tokenId, "legion_research", params);
      consecutiveFailures = 0;
    } catch (err) {
      consecutiveFailures++;
      if (consecutiveFailures === 1) {
        errors.push(`科技 ${params.researchId} 研究失败：${err.message}`);
      }
    }
    sent++;
    onProgress?.(sent / commands.length, `${sent}/${commands.length} 条`);
  }

  if (errors.length > 0) {
    return {
      success: false,
      // 带上进度：科技这一段可以随时中断后重新应用，重新进来会重读当前等级只补剩下的差值，
      // 不会从头再发一遍（原来那版不管当前几级都发 targetLevel 条，断了就得全部重来）
      message: `${errors.length} 处科技没同步到位，已完成 ${sent}/${commands.length} 条（${errors[0]}）`,
    };
  }
  return {
    success: true,
    // 带上末段间隔：能看到服务端到底容忍多快，也便于判断这一轮有没有被限流过
    message: `科技配置已同步（${sent} 条研究命令，末段间隔 ${rateState.interval}ms）`,
  };
};

const partMap = {
  1: "武器",
  2: "铠甲",
  3: "头冠",
  4: "坐骑",
};

const attrMap = {
  1: "攻击",
  2: "血量",
  3: "防御",
  4: "速度",
  5: "破甲",
  6: "破甲抵抗",
  7: "精准",
  8: "格挡",
  9: "减伤",
  10: "暴击",
  11: "暴击抵抗",
  12: "爆伤",
  13: "爆伤抵抗",
  14: "技能伤害",
  15: "免控",
  16: "眩晕免疫",
  17: "冰冻免疫",
  18: "沉默免疫",
  19: "流血免疫",
  20: "中毒免疫",
  21: "灼烧免疫",
};

const heroQualities = computed(() => {
  return ["全部", "红将", "橙将", "紫将"];
});

const heroCountries = computed(() => {
  const countries = new Set(["全部"]);
  Object.values(HERO_DICT).forEach((hero) => {
    if (hero.type) countries.add(hero.type);
  });
  return Array.from(countries);
});

const getHeroQuality = (heroId) => {
  const prefix = Math.floor(heroId / 100);
  if (prefix === 1) return "红将";
  if (prefix === 2) return "橙将";
  if (prefix === 3) return "紫将";
  return "其他";
};

const getFishInfo = (artifactId) => {
  if (!artifactId || artifactId === -1) return null;

  for (const [fishId, book] of Object.entries(artifactBooks.value)) {
    if (book.artifactId === artifactId) {
      const fishData = FishMap[fishId];
      if (fishData) {
        return {
          fishId: Number(fishId),
          name: fishData.name,
          artifactId: book.artifactId,
          star: book.claimedStar || 0,
        };
      }
    }
  }
  return null;
};

const getFishNameByArtifactId = (artifactId) => {
  const fishInfo = getFishInfo(artifactId);
  return fishInfo ? fishInfo.name : null;
};

const getFishNameById = (fishId) => {
  if (!fishId) return null;
  const fishData = FishMap[fishId];
  return fishData ? fishData.name : `鱼灵${fishId}`;
};

const getPearlSkillNameById = (skillId) => {
  if (!skillId) return null;
  const skillData = PearlMap[skillId];
  return skillData ? skillData.name : null;
};

const getSlotColors = (slotMap) => {
  if (!slotMap) return null;
  const colors = [];
  for (const slot of Object.values(slotMap)) {
    if (slot.colorId) {
      const colorData = color[slot.colorId];
      colors.push(colorData ? colorData.value : "white");
    }
  }
  return colors.length > 0 ? colors : null;
};

const getPearlDataByArtifactId = (artifactId) => {
  if (!artifactId || artifactId === -1) return null;
  for (const [pearlId, pearlData] of Object.entries(pearlMap.value)) {
    if (pearlData.artifactId === artifactId) {
      return pearlData;
    }
  }
  return null;
};

const getPearlSkillNameByArtifactId = (artifactId) => {
  const pearlData = getPearlDataByArtifactId(artifactId);
  if (!pearlData || !pearlData.skillId) return null;
  const skillData = PearlMap[pearlData.skillId];
  return skillData ? skillData.name : null;
};

const getSlotColorsByArtifactId = (artifactId) => {
  const pearlData = getPearlDataByArtifactId(artifactId);
  if (!pearlData || !pearlData.slotMap) return null;
  const colors = [];
  for (const slot of Object.values(pearlData.slotMap)) {
    if (slot.colorId) {
      const colorData = color[slot.colorId];
      colors.push(colorData ? colorData.value : "white");
    }
  }
  return colors.length > 0 ? colors : null;
};

const allHeroList = computed(() => {
  const heroes = Object.entries(roleHeroesData.value).map(([id, hero]) => {
    const heroInfo = HERO_DICT[hero.heroId] || {};
    return {
      id: Number(hero.heroId),
      name: heroInfo.name || `武将${hero.heroId}`,
      type: heroInfo.type || "未知",
      avatar: heroInfo.avatar || null,
      quality: getHeroQuality(Number(hero.heroId)),
      artifactId: hero.artifactId || null,
      attachmentUid: hero.attachmentUid || null,
      heroData: hero,
    };
  });

  const countryOrder = { 魏国: 1, 蜀国: 2, 吴国: 3, 群雄: 4 };
  const qualityOrder = { 红将: 1, 橙将: 2, 紫将: 3, 其他: 4 };

  return heroes.sort((a, b) => {
    const countryA = countryOrder[a.type] || 99;
    const countryB = countryOrder[b.type] || 99;
    if (countryA !== countryB) return countryA - countryB;

    const qualityA = qualityOrder[a.quality] || 99;
    const qualityB = qualityOrder[b.quality] || 99;
    if (qualityA !== qualityB) return qualityA - qualityB;

    return a.id - b.id;
  });
});

const filteredHeroList = computed(() => {
  let list = allHeroList.value;

  if (selectedQuality.value !== "全部") {
    list = list.filter((hero) => hero.quality === selectedQuality.value);
  }

  if (selectedCountry.value !== "全部") {
    list = list.filter((hero) => hero.type === selectedCountry.value);
  }

  if (heroSearchKeyword.value) {
    const keyword = heroSearchKeyword.value.toLowerCase();
    list = list.filter((hero) => hero.name.toLowerCase().includes(keyword));
  }

  return list;
});

const currentTeamHeroes = computed(() => {
  if (!currentTeamInfo.value) return [];
  const teamInfo = currentTeamInfo.value;
  return Object.entries(teamInfo)
    .map(([key, hero]) => {
      const heroData = roleHeroesData.value[String(hero?.heroId || hero?.id)];
      return {
        position: hero?.battleTeamSlot ?? Number(key),
        heroId: hero?.heroId || hero?.id,
        level: hero?.level || null,
        artifactId: hero?.artifactId || null,
        attachmentUid: hero?.attachmentUid || null,
        power: heroData?.power || null,
        attack: heroData?.attack || null,
        hp: heroData?.hp || null,
        speed: heroData?.speed || null,
      };
    })
    .filter((h) => h.heroId)
    .sort((a, b) => a.position - b.position);
});

const editingHeroes = computed(() => {
  if (Object.keys(editingTeamHeroes.value).length > 0) {
    return Object.entries(editingTeamHeroes.value)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([pos, hero]) => {
        const heroData = roleHeroesData.value[String(hero?.heroId)];
        return {
          position: Number(pos),
          heroId: hero?.heroId,
          level: hero?.level || null,
          artifactId: hero?.artifactId || null,
          attachmentUid: hero?.attachmentUid || null,
          power: heroData?.power || null,
          attack: heroData?.attack || null,
          hp: heroData?.hp || null,
          speed: heroData?.speed || null,
        };
      })
      .filter((h) => h.heroId);
  }
  return currentTeamHeroes.value;
});

const getFirstEmptySlot = () => {
  for (let i = 0; i < 5; i++) {
    const hero = editingHeroes.value.find((h) => h.position === i);
    if (!hero) return i;
  }
  return 0;
};

const getLineupsByTeamId = (teamId) => {
  return savedLineups.value.filter((lineup) => lineup.teamId === teamId);
};

const toggleLineupExpand = (lineup) => {
  if (expandedLineup.value === lineup) {
    expandedLineup.value = null;
  } else {
    expandedLineup.value = lineup;
  }
};

const hasEditingChanges = computed(() => {
  if (Object.keys(editingTeamHeroes.value).length === 0) return false;
  const current = JSON.stringify(
    currentTeamHeroes.value
      .map((h) => `${h.position}:${h.heroId}`)
      .sort()
      .join(","),
  );
  const editing = JSON.stringify(
    editingHeroes.value
      .map((h) => `${h.position}:${h.heroId}`)
      .sort()
      .join(","),
  );
  return current !== editing;
});

const getHeroName = (heroId) => {
  if (!heroId) return null;
  return HERO_DICT[heroId]?.name || null;
};

const getHeroAvatar = (heroId) => {
  if (!heroId) return null;
  return HERO_DICT[heroId]?.avatar || null;
};

const formatTime = (timestamp) => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
};

const formatLevel = (level) => {
  if (!level) return "";
  return String(level);
};

const getAttrName = (attrId) => {
  return attrMap[attrId] || `属性${attrId}`;
};

const getEquipBonus = (partId) => {
  if (!selectedHeroEquipment.value || !selectedHeroEquipment.value[partId]) {
    return 0;
  }
  const equip = selectedHeroEquipment.value[partId];
  const bonusType =
    partId === 1
      ? "quenchAttackExt"
      : partId === 3
        ? "quenchDefenseExt"
        : "quenchHpExt";
  return equip[bonusType] || 0;
};

const getEquipSlots = (partId) => {
  if (!selectedHeroEquipment.value || !selectedHeroEquipment.value[partId]) {
    return [];
  }
  const quenches = selectedHeroEquipment.value[partId].quenches || {};
  const slotList = [];
  const slotKeys = Object.keys(quenches).sort((a, b) => Number(a) - Number(b));

  for (const key of slotKeys) {
    const slotId = Number(key);
    const slot = quenches[key];
    slotList.push({
      id: slotId,
      attrId: slot.attrId || null,
      attrNum: slot.attrNum || 0,
      isLocked: slot.isLocked || slot.locked || false,
      colorId: slot.colorId || 0,
    });
  }

  return slotList;
};

const showHeroRefineModal = async (hero) => {
  refineModalTitle.value = `${getHeroName(hero.heroId) || `武将${hero.heroId}`} - 装备洗练`;
  refineModalVisible.value = true;
  refineModalLoading.value = true;
  selectedHeroEquipment.value = null;

  const token = tokenStore.selectedToken;
  if (!token) {
    message.warning("请先选择Token");
    refineModalLoading.value = false;
    return;
  }

  const tokenId = token.id;
  const status = tokenStore.getWebSocketStatus(tokenId);
  if (status !== "connected") {
    message.error("WebSocket未连接，无法获取装备信息");
    refineModalLoading.value = false;
    return;
  }

  try {
    const heroData = allHeroesData.value[String(hero.heroId)];
    if (heroData?.equipment) {
      selectedHeroEquipment.value = heroData.equipment;
    } else {
      const roleInfo = await tokenStore.sendMessageWithPromise(
        tokenId,
        "role_getroleinfo",
        {},
      );
      const role = roleInfo?.role || roleInfo;
      const heroes = role?.heroes || {};
      allHeroesData.value = heroes;

      const currentHero = heroes[String(hero.heroId)];
      selectedHeroEquipment.value = currentHero?.equipment || null;
    }

    if (!selectedHeroEquipment.value) {
      message.warning("未找到该武将的装备数据");
    }
  } catch (error) {
  } finally {
    refineModalLoading.value = false;
  }
  await delay(COMMAND_DELAY);
};

const openExchangeModal = (hero) => {
  exchangeMode.value = "exchange";
  exchangeHero.value = hero;
  exchangeTargetHeroId.value = null;
  heroSearchKeyword.value = "";
  selectedQuality.value = "全部";
  selectedCountry.value = "全部";
  exchangeModalVisible.value = true;
};

const openAddHeroModal = () => {
  if (editingHeroes.value.length >= 5) {
    message.warning("阵容已满，无法上阵更多英雄");
    return;
  }
  exchangeMode.value = "add";
  exchangeHero.value = null;
  exchangeTargetHeroId.value = null;
  heroSearchKeyword.value = "";
  selectedQuality.value = "全部";
  selectedCountry.value = "全部";
  exchangeModalVisible.value = true;
};

const selectExchangeHero = (hero) => {
  exchangeTargetHeroId.value = hero.id;
};

const confirmHeroAction = () => {
  if (!exchangeTargetHeroId.value) {
    message.warning("请选择武将");
    return;
  }

  if (Object.keys(editingTeamHeroes.value).length === 0) {
    currentTeamHeroes.value.forEach((h) => {
      editingTeamHeroes.value[h.position] = {
        heroId: h.heroId,
        level: h.level || null,
        artifactId: h.artifactId || null,
        attachmentUid: h.attachmentUid || null,
      };
    });
  }

  if (exchangeMode.value === "add") {
    const slot = getFirstEmptySlot();
    const targetHeroData =
      roleHeroesData.value[String(exchangeTargetHeroId.value)];
    const currentTeamHeroInfo = currentTeamInfo.value?.[slot];
    editingTeamHeroes.value[slot] = {
      heroId: exchangeTargetHeroId.value,
      level: currentTeamHeroInfo?.level || targetHeroData?.level || null,
      artifactId: targetHeroData?.artifactId || null,
      attachmentUid: targetHeroData?.attachmentUid || null,
    };
    message.success(
      `${getHeroName(exchangeTargetHeroId.value)} 已上阵到位置 ${slot + 1}`,
    );
  } else {
    if (!exchangeHero.value) {
      message.warning("请选择要更换的武将");
      return;
    }
    const originalArtifactId = exchangeHero.value.artifactId;
    const originalAttachmentUid = exchangeHero.value.attachmentUid;
    const targetHeroData =
      roleHeroesData.value[String(exchangeTargetHeroId.value)];
    editingTeamHeroes.value[exchangeHero.value.position] = {
      heroId: exchangeTargetHeroId.value,
      level: targetHeroData?.level || null,
      artifactId: originalArtifactId,
      attachmentUid: originalAttachmentUid,
    };
    message.success(
      `已将 ${getHeroName(exchangeHero.value.heroId)} 更换为 ${getHeroName(exchangeTargetHeroId.value)}`,
    );
  }

  exchangeModalVisible.value = false;
};

const removeHero = (hero) => {
  if (Object.keys(editingTeamHeroes.value).length === 0) {
    currentTeamHeroes.value.forEach((h) => {
      editingTeamHeroes.value[h.position] = {
        heroId: h.heroId,
        level: h.level || null,
        artifactId: h.artifactId || null,
        attachmentUid: h.attachmentUid || null,
      };
    });
  }

  delete editingTeamHeroes.value[hero.position];
  message.success(`${getHeroName(hero.heroId)} 已下阵`);
};

const onDragStart = (event, hero) => {
  draggedHeroId.value = hero.heroId;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", JSON.stringify(hero));
};

const onDragEnd = () => {
  draggedHeroId.value = null;
  dragOverPosition.value = null;
};

const onDragOver = (event, hero) => {
  if (draggedHeroId.value !== hero.heroId) {
    dragOverPosition.value = hero.position;
  }
};

const onDragLeave = () => {
  dragOverPosition.value = null;
};

const onDrop = (event, targetHero) => {
  event.preventDefault();
  dragOverPosition.value = null;

  if (!draggedHeroId.value || draggedHeroId.value === targetHero.heroId) {
    return;
  }

  const draggedHero = editingHeroes.value.find(
    (h) => h.heroId === draggedHeroId.value,
  );
  if (!draggedHero) return;

  if (Object.keys(editingTeamHeroes.value).length === 0) {
    currentTeamHeroes.value.forEach((h) => {
      editingTeamHeroes.value[h.position] = {
        heroId: h.heroId,
        level: h.level || null,
        artifactId: h.artifactId || null,
        attachmentUid: h.attachmentUid || null,
      };
    });
  }

  const draggedPos = draggedHero.position;
  const targetPos = targetHero.position;

  const draggedHeroData = editingTeamHeroes.value[draggedPos];
  const targetHeroData = editingTeamHeroes.value[targetPos];

  editingTeamHeroes.value[draggedPos] = targetHeroData;
  editingTeamHeroes.value[targetPos] = draggedHeroData;

  message.success(
    `已将 ${getHeroName(draggedHero.heroId)} 与 ${getHeroName(targetHero.heroId)} 交换位置`,
  );

  draggedHeroId.value = null;
};

const loadSavedLineups = () => {
  try {
    const token = tokenStore.selectedToken;
    if (!token) return;
    const key = `${STORAGE_KEY}_${token.id}`;
    const data = localStorage.getItem(key);
    if (data) {
      savedLineups.value = JSON.parse(data);
    } else {
      savedLineups.value = [];
    }
  } catch (e) {
    console.error("加载保存的阵容失败:", e);
    savedLineups.value = [];
  }
};

const saveLineupsToStorage = () => {
  try {
    const token = tokenStore.selectedToken;
    if (!token) return;
    const key = `${STORAGE_KEY}_${token.id}`;
    localStorage.setItem(key, JSON.stringify(savedLineups.value));
  } catch (e) {
    console.error("保存阵容到缓存失败:", e);
    message.error("保存阵容失败");
  }
};

const refreshTeamInfo = async () => {
  const now = Date.now();
  if (now - lastRefreshTime < REFRESH_DEBOUNCE) {
    return;
  }
  lastRefreshTime = now;

  const token = tokenStore.selectedToken;
  if (!token) {
    message.warning("请先选择Token");
    return;
  }

  const tokenId = token.id;
  const status = tokenStore.getWebSocketStatus(tokenId);
  if (status !== "connected") {
    message.error("WebSocket未连接，无法获取数据");
    return;
  }

  loading.value = true;
  try {
    let presetTeamResult = await tokenStore.sendMessageWithPromise(
      tokenId,
      "presetteam_getinfo",
      {},
    );

    const teamsFromGame =
      presetTeamResult?.presetTeamInfo?.presetTeamInfo || {};
    const gameTeamIds = Object.keys(teamsFromGame)
      .filter((k) => /^\d+$/.test(k))
      .map(Number)
      .sort((a, b) => a - b);
    const availableTeamIds = gameTeamIds.length
      ? gameTeamIds
      : [1, 2, 3, 4, 5, 6];

    let targetTeamId = presetTeamResult?.presetTeamInfo?.useTeamId || 1;
    if (!availableTeamIds.includes(targetTeamId)) {
      targetTeamId = availableTeamIds[0];
    }

    const currentIndex = availableTeamIds.indexOf(targetTeamId);
    const otherTeamId =
      availableTeamIds[currentIndex === 0 ? 1 : currentIndex - 1] ||
      availableTeamIds[0];

    if (otherTeamId !== targetTeamId && availableTeamIds.length > 1) {
      await tokenStore.sendMessageWithPromise(tokenId, "presetteam_saveteam", {
        teamId: otherTeamId,
      });

      await delay(COMMAND_DELAY);

      await tokenStore.sendMessageWithPromise(tokenId, "presetteam_saveteam", {
        teamId: targetTeamId,
      });

      await delay(COMMAND_DELAY);
    }

    // 这两个读互不依赖，并行发起；原来串行还各带一次 delay，刷新一次白等一秒。
    // 被限流时读也会一起被拒（200400），那样界面就停在旧数据上，所以退避后再读一次
    const readBoth = () =>
      Promise.all([
        tokenStore.sendMessageWithPromise(
          tokenId,
          "presetteam_getinfo",
          {},
          8000,
        ),
        tokenStore.sendMessageWithPromise(
          tokenId,
          "role_getroleinfo",
          {},
          8000,
        ),
      ]);
    let reads;
    try {
      reads = await readBoth();
    } catch (err) {
      if (!isRateLimited(err)) throw err;
      await delay(2500);
      reads = await readBoth();
    }
    const [latestPresetTeam, roleInfo] = reads;
    presetTeamResult = latestPresetTeam;
    const role = roleInfo?.role || roleInfo;
    roleHeroesData.value = role?.heroes || {};
    allHeroesData.value = role?.heroes || {};
    artifactBooks.value = role?.artifactBooks || {};
    pearlMap.value = role?.pearlMap || {};

    presetTeamData.value = presetTeamResult?.presetTeamInfo;

    if (presetTeamResult) {
      tokenStore.$patch((state) => {
        state.gameData = {
          ...(state.gameData ?? {}),
          presetTeam: presetTeamResult,
        };
      });
    }

    if (presetTeamData.value) {
      const updatedTeamsFromGame = presetTeamData.value.presetTeamInfo || {};
      currentTeamId.value = presetTeamData.value.useTeamId || 1;
      availableTeams.value = availableTeamIds;

      const currentTeam =
        updatedTeamsFromGame[currentTeamId.value] ||
        updatedTeamsFromGame[String(currentTeamId.value)];
      currentTeamInfo.value = currentTeam?.teamInfo || {};
      editingTeamHeroes.value = {};
    }

    message.success("数据已刷新");
  } catch (error) {
    message.error(`获取数据失败: ${error.message}`);
  } finally {
    loading.value = false;
  }
};

const saveCurrentLineup = async () => {
  if (editingHeroes.value.length === 0) {
    message.warning("当前阵容为空，无法保存");
    return;
  }

  const token = tokenStore.selectedToken;
  if (!token) {
    message.warning("请先选择Token");
    return;
  }

  const tokenId = token.id;
  const status = tokenStore.getWebSocketStatus(tokenId);
  if (status !== "connected") {
    message.error("WebSocket未连接，无法保存阵容");
    return;
  }

  loading.value = true;

  try {
    const roleInfo = await tokenStore.sendMessageWithPromise(
      tokenId,
      "role_getroleinfo",
      {},
    );
    await delay(COMMAND_DELAY);

    const role = roleInfo?.role || roleInfo;
    const legionResearch = role?.legionResearch || {};
    const currentArtifactBooks = role?.artifactBooks || {};
    const currentHeroes = role?.heroes || {};
    const pearlMap = role?.pearlMap || {};

    const presetTeamResult = await tokenStore.sendMessageWithPromise(
      tokenId,
      "presetteam_getinfo",
      {},
    );
    await delay(COMMAND_DELAY);

    const presetInfo =
      presetTeamResult?.presetTeamInfo?.presetTeamInfo ||
      presetTeamResult?.presetTeamInfo ||
      {};
    const teamData =
      presetInfo[currentTeamId.value] ||
      presetInfo[String(currentTeamId.value)];
    const weaponId = teamData?.weapon?.weaponId || null;
    const teamInfo = teamData?.teamInfo || {};

    const lineupName = `阵容${currentTeamId.value} - ${new Date().toLocaleTimeString()}`;

    const fishAssignments = {};
    for (const [fishId, book] of Object.entries(currentArtifactBooks)) {
      if (book.artifactId && book.artifactId !== -1) {
        fishAssignments[book.artifactId] = Number(fishId);
      }
    }

    const heroesData = editingHeroes.value.map((hero) => {
      const heroData = currentHeroes[String(hero.heroId)];
      const artifactId = heroData?.artifactId || hero.artifactId || null;
      const teamHeroInfo = teamInfo[hero.position];
      // 先走 artifactBooks 映射；映射查不到时，按 HeroFillInfo 同款逻辑
      // 取 hero.artifactId 前 4 位兜底（某些新鱼灵的 book.artifactId 可能缺失或与英雄身上的不一致）
      let fishId = artifactId ? fishAssignments[artifactId] : null;
      if (!fishId && artifactId && artifactId !== -1) {
        const fishTypeStr = (artifactId + "").substring(0, 4);
        const fishTypeNum = Number(fishTypeStr);
        if (FishMap[fishTypeNum]) {
          fishId = fishTypeNum;
        }
      }
      // 鱼珠挂在「鱼灵图鉴(artifactId)」上，预设队伍信息(teamInfo)里根本没有 pearlId 字段，
      // 之前用 teamHeroInfo.pearlId 永远取到 null——明明镶了鱼珠却存成空，
      // 应用时 .filter(h => h.pearlId) 会把鱼珠整段跳过。
      // 正确做法和显示层 getPearlDataByArtifactId 一致：拿武将佩戴的 artifactId 去 pearlMap 反查。
      let pearlId = null;
      let pearlData = null;
      if (artifactId && artifactId !== -1) {
        for (const [pId, pData] of Object.entries(pearlMap)) {
          if (pData.artifactId === artifactId) {
            pearlId = Number(pId);
            pearlData = pData;
            break;
          }
        }
      }
      const slotMap = pearlData?.slotMap || null;
      return {
        position: hero.position,
        heroId: hero.heroId,
        level: teamHeroInfo?.level || null,
        attachmentUid: hero.attachmentUid || null,
        fishId: fishId || null,
        pearlId: pearlId,
        skillId: pearlData?.skillId || null,
        slotMap: slotMap,
        power: heroData?.power || null,
        attack: heroData?.attack || null,
        hp: heroData?.hp || null,
        speed: heroData?.speed || null,
      };
    });

    savedLineups.value.unshift({
      id: generateLineupId(),
      name: lineupName,
      heroes: heroesData,
      teamId: currentTeamId.value,
      savedAt: Date.now(),
      applying: false,
      legionResearch: legionResearch,
      weaponId: weaponId,
    });

    saveLineupsToStorage();
    message.success(`阵容已保存: ${lineupName}`);
  } catch (error) {
    message.error(`保存阵容失败: ${error.message}`);
  } finally {
    loading.value = false;
  }
};

const LEVEL_ORDER_THRESHOLDS = [
  { level: 100, order: 1 },
  { level: 200, order: 2 },
  { level: 300, order: 3 },
  { level: 500, order: 4 },
  { level: 700, order: 5 },
  { level: 900, order: 6 },
  { level: 1100, order: 7 },
  { level: 1300, order: 8 },
  { level: 1500, order: 9 },
  { level: 1800, order: 10 },
  { level: 2100, order: 11 },
  { level: 2400, order: 12 },
  { level: 2800, order: 13 },
  { level: 3200, order: 14 },
  { level: 3600, order: 15 },
  { level: 4000, order: 16 },
  { level: 4500, order: 17 },
  { level: 5000, order: 18 },
  { level: 5500, order: 19 },
];

const getNextOrderLevel = (currentLevel) => {
  for (const threshold of LEVEL_ORDER_THRESHOLDS) {
    if (currentLevel < threshold.level) {
      return threshold.level;
    }
  }
  return null;
};

const getOrder = (level) => {
  let order = 0;
  for (const threshold of LEVEL_ORDER_THRESHOLDS) {
    if (level >= threshold.level) {
      order = threshold.order;
    } else {
      break;
    }
  }
  return order;
};

/**
 * 把一个武将的等级调到 targetLevel（高于目标只能重生打回 1 级重升，低于目标逐段补）
 *
 * 语义与原来一致，改了三点，都不影响最终等级：
 * 1) 升级步长一次吃满「到下一个进阶门槛」的距离。原来每轮最多 50 级，
 *    从 1 级升到 3000 级要发六十多条命令，现在十几条就够；
 * 2) 超时不重试——确认包超时时命令往往已经生效，重试会把等级顶过目标值
 *    （这就是「等级不对」的老根因）。只有 200400「操作太快」是明确拒绝，
 *    那种由 sendThrottled 退避后重发同一条，安全；
 * 3) order 一律本地按门槛推算，不读响应体：升级/进阶服务端只回通用同步包，
 *    只能按命令名先进先出猜归属，响应内容可能对不上号。
 */
const applyHeroLevel = async (
  tokenId,
  heroId,
  targetLevel,
  currentLevel,
  currentOrder = 0,
  slot = -1,
  onProgress,
) => {
  if (!targetLevel || targetLevel <= 0)
    return { success: true, message: "无目标等级", level: currentLevel };

  const send = (cmd, params) =>
    tokenStore.sendMessageWithPromise(tokenId, cmd, params, 8000);

  let actualCurrentLevel = currentLevel;
  let actualCurrentOrder = currentOrder;
  let reborn = false;
  let stopped = null;

  if (actualCurrentLevel > targetLevel) {
    if (slot >= 0) {
      try {
        await send("hero_gobackbattle", { slot });
      } catch (err) {}
      await delay(COMMAND_DELAY);
    }

    try {
      await send("hero_rebirth", { heroId });
      reborn = true;
      actualCurrentLevel = 1;
      actualCurrentOrder = 0;
    } catch (err) {
      // 重生没成就不能当「已回到 1 级」继续升，否则等级会叠上去
      stopped = `重生失败：${err.message}`;
    }
    await delay(COMMAND_DELAY);

    if (reborn && slot >= 0) {
      try {
        await send("hero_gointobattle", { heroId, slot });
      } catch (err) {
        stopped = `重生后归位失败：${err.message}`;
      }
      await delay(COMMAND_DELAY);
    }
  }

  if (stopped) {
    return {
      success: false,
      message: stopped,
      level: actualCurrentLevel,
      reborn,
    };
  }

  // 已越过进阶门槛但没进阶，服务端不会让继续升级
  const expectedOrder = getOrder(actualCurrentLevel);
  if (actualCurrentOrder < expectedOrder) {
    try {
      await sendThrottled(tokenId, "hero_heroupgradeorder", { heroId });
      actualCurrentOrder = expectedOrder;
    } catch (err) {}
  }

  if (actualCurrentLevel >= targetLevel) {
    return {
      success: true,
      message: "等级已达标",
      level: actualCurrentLevel,
      reborn,
    };
  }

  while (actualCurrentLevel < targetLevel) {
    const nextOrderLevel = getNextOrderLevel(actualCurrentLevel);
    const cap = nextOrderLevel
      ? Math.min(nextOrderLevel, targetLevel)
      : targetLevel;

    // 升级目标跨过进阶门槛时，服务端要求先进阶再升级。
    // 例如 50→100 会被拒 20002，因为 100 级需要 order≥1。
    // 先在本地把 order 补到位，再发升级命令。
    if (nextOrderLevel && cap >= nextOrderLevel) {
      const neededOrder = getOrder(nextOrderLevel);
      if (actualCurrentOrder < neededOrder) {
        try {
          await sendThrottled(tokenId, "hero_heroupgradeorder", { heroId });
          actualCurrentOrder = neededOrder;
        } catch (err) {
          // 进阶失败不阻塞——有些情况（已进阶/材料不足）升级仍可能成功
          console.warn(
            `⚔️ ${getHeroName(heroId) || heroId} 预进阶到 order ${neededOrder} 失败:`,
            err.message,
          );
        }
      }
    }

    // 分段升级：每次最多升 MAX_UPGRADE_CHUNK 级。
    // 原来一步到位（如 4500→5050 一次升 550 级），服务端可能拒绝返回 20002。
    // 分段后每段最多 200 级，到达门槛时先做进阶再继续，与游戏内「一键升级」行为一致。
    const MAX_UPGRADE_CHUNK = 200;
    let upgradeFailed = false;
    while (actualCurrentLevel < cap) {
      const chunk = Math.min(MAX_UPGRADE_CHUNK, cap - actualCurrentLevel);
      try {
        await sendThrottled(tokenId, "hero_heroupgradelevel", {
          heroId,
          upgradeNum: chunk,
        });
      } catch (err) {
        // 200400 已在 sendThrottled 里退避重发过，能走到这里说明被服务端明确拒绝。
        // 常见原因：需要先进阶（20002）、材料不足等。
        // 非限流错误且目标跨进阶门槛：尝试进阶后重试一次
        if (!isRateLimited(err) && nextOrderLevel && cap >= nextOrderLevel) {
          try {
            await sendThrottled(tokenId, "hero_heroupgradeorder", { heroId });
            actualCurrentOrder = getOrder(nextOrderLevel);
            // 进阶成功，重试升级
            await sendThrottled(tokenId, "hero_heroupgradelevel", {
              heroId,
              upgradeNum: chunk,
            });
          } catch (retryErr) {
            // 进阶+重试升级都失败，读取真实等级避免误判
            try {
              const verify = await send("role_getroleinfo");
              const realLevel = Number(verify?.role?.heroes?.[String(heroId)]?.level ?? actualCurrentLevel);
              actualCurrentLevel = realLevel;
            } catch {}
            stopped = `升到 ${cap} 级时被拒：${retryErr.message}`;
            upgradeFailed = true;
            break;
          }
        } else {
          // 限流错误或无法进阶：读取真实等级（升级可能已部分生效）
          try {
            const verify = await send("role_getroleinfo");
            const realLevel = Number(verify?.role?.heroes?.[String(heroId)]?.level ?? actualCurrentLevel);
            actualCurrentLevel = realLevel;
          } catch {}
          stopped = `升到 ${cap} 级时被拒：${err.message}`;
          upgradeFailed = true;
          break;
        }
      }
      actualCurrentLevel += chunk;
    }
    if (upgradeFailed) break;

    onProgress?.(actualCurrentLevel, targetLevel);

    // 确保进阶到位（兜底：预进阶可能已做过，这里不会重复）
    if (nextOrderLevel && actualCurrentLevel >= nextOrderLevel) {
      const neededOrder = getOrder(actualCurrentLevel);
      if (actualCurrentOrder < neededOrder) {
        try {
          await sendThrottled(tokenId, "hero_heroupgradeorder", { heroId });
          actualCurrentOrder = neededOrder;
        } catch (err) {
          stopped = `${actualCurrentLevel} 级进阶被拒：${err.message}`;
          break;
        }
      }
    }
  }

  return {
    success: !stopped,
    message: stopped || `等级已升至 ${actualCurrentLevel}`,
    level: actualCurrentLevel,
    reborn,
  };
};

const applyLineup = async (lineup) => {
  const token = tokenStore.selectedToken;
  if (!token) {
    message.warning("请先选择Token");
    return;
  }

  const tokenId = token.id;
  const status = tokenStore.getWebSocketStatus(tokenId);
  if (status !== "connected") {
    message.error("WebSocket未连接，无法应用阵容");
    return;
  }

  if (lineup.teamId !== currentTeamId.value) {
    message.warning(
      `此阵容仅适用于阵容槽位 ${lineup.teamId}，当前槽位为 ${currentTeamId.value}`,
    );
    return;
  }

  lineup.applying = true;
  state.value.isRunning = true;
  const errors = [];

  const perf = createStageTimer(`应用阵容 ${lineup.name}`);
  const send = (cmd, params = {}) =>
    tokenStore.sendMessageWithPromise(tokenId, cmd, params, 8000);
  // 每轮从起步间隔重新开始，上一轮被限流撑大的间隔不带过来
  rateState.interval = STEP_DELAY;

  /**
   * 断线就整段收手。抛出去而不是 return：后面还有好几个阶段，
   * 一个个判断容易漏，而漏掉的那个会按「8s 超时 × 命令数」白耗。
   * send 在断线后不会立刻报错（包被塞进已停摆的队列），所以只能自己看连接状态
   */
  const ensureAlive = (stageName) => {
    if (isTokenAlive(tokenId)) return;
    const err = new Error(`连接已断开，「${stageName}」及之后的步骤没有执行`);
    err.connectionLost = true;
    throw err;
  };
  beginLineupProgress(`应用阵容 ${lineup.name}`, APPLY_PROGRESS_STAGES);

  const getTeamHeroes = (teamInfo) => {
    if (!teamInfo) return [];
    return Object.entries(teamInfo)
      .map(([key, hero]) => ({
        position: hero?.battleTeamSlot ?? Number(key),
        heroId: hero?.heroId || hero?.id,
        artifactId: hero?.artifactId || null,
        attachmentUid: hero?.attachmentUid || null,
      }))
      .filter((h) => h.heroId)
      .sort((a, b) => a.position - b.position);
  };

  // role_getroleinfo 返回整份角色数据，是这套流程里最重的请求。
  // 两个读接口相互独立，并行发起（仅 2 个并发读，远低于风控阈值）；
  // 原来串行还各带一次 500ms delay，读一次就要白等一秒多。
  // 中途读到的数据只用来算差值，不写 allHeroesData / roleHeroesData：
  // 那会儿命令还没跑完，读到的是中间状态，写进缓存会让属性面板和洗练弹窗显示错值；
  // 界面缓存统一由收尾的 refreshTeamInfo 写回
  const fetchLatestData = async (teamId = null) => {
    const [roleInfo, presetTeam] = await Promise.all([
      send("role_getroleinfo"),
      send("presetteam_getinfo"),
    ]);
    const role = roleInfo?.role || roleInfo || {};
    const presetInfo =
      presetTeam?.presetTeamInfo?.presetTeamInfo ||
      presetTeam?.presetTeamInfo ||
      {};
    const targetTeamId = teamId || currentTeamId.value;
    const team = presetInfo[targetTeamId] || presetInfo[String(targetTeamId)];
    return {
      heroes: role.heroes || {},
      teamInfo: team?.teamInfo || {},
      // 玩具（默认武器）就在预设槽位数据里，后面不用再单独读一次 presetteam_getinfo
      weaponId: team?.weapon?.weaponId ?? null,
      pearlMap: role.pearlMap || {},
      artifactBooks: role.artifactBooks || {},
      legionResearch: role.legionResearch || {},
    };
  };

  // 鱼灵/鱼珠阶段只需要角色数据，别再连带读一份预设阵容
  const fetchRoleOnly = async () => {
    const roleInfo = await send("role_getroleinfo");
    const role = roleInfo?.role || roleInfo || {};
    return {
      heroes: role.heroes || {},
      pearlMap: role.pearlMap || {},
      artifactBooks: role.artifactBooks || {},
      legionResearch: role.legionResearch || {},
    };
  };

  const isIgnorableError = (err) => {
    const msg = err.message || "";
    return msg.includes("200020");
  };

  try {
    const targetHeroes = [...lineup.heroes];
    markLineupProgress("读取最新数据");

    let {
      heroes,
      teamInfo,
      weaponId: currentWeaponId,
      pearlMap: currentPearlMap,
      artifactBooks: currentArtifactBooks,
      // 科技只被 legion_research / legion_resetresearch 改，后面那些换将/上下阵/升级/鱼灵/玩具
      // 都碰不到它，所以这一份直到最后的科技阶段仍然有效，不用再读一次
      legionResearch: currentLegionResearch,
    } = await fetchLatestData();
    let currentHeroes = getTeamHeroes(teamInfo);
    markLineupProgress("读取最新数据", 1);
    perf.mark("初始读取");
    markLineupProgress("附件归位");
    ensureAlive("附件归位");

    const attachmentToHero = {};
    for (const [id, hero] of Object.entries(heroes)) {
      if (hero.attachmentUid && hero.attachmentUid !== -1) {
        attachmentToHero[hero.attachmentUid] = Number(id);
      }
    }

    const currentHeroIds = new Set(currentHeroes.map((h) => h.heroId));
    // 动过队伍就必须重读：hero_exchange 对调的是整份养成（等级也跟着变），
    // 而且附件归位为了换将会先把武将塞进空槽——即便 exchange 失败，队伍也已经变了
    let attachmentTouched = false;

    // ---- 附件归位辅助函数 ----
    // 找出当前未被占用的槽位编号（0~4），按编号升序返回
    const getFreeSlots = () => {
      const occupied = new Set(currentHeroes.map((h) => h.position));
      const free = [];
      for (let s = 0; s < 5; s++) {
        if (!occupied.has(s)) free.push(s);
      }
      return free;
    };

    // 确保武将 on team 以便 hero_exchange。已在阵上返回 -1（无需操作）；
    // 不在阵上则找空槽上阵，满员时先把 holder（在阵上的那个）临时下阵腾位。
    // 返回值：>=0 新上阵的槽位；-1 已在阵上；-2 上阵失败
    const placeForSwap = async (heroId, holderId) => {
      if (currentHeroIds.has(heroId)) return -1;

      let free = getFreeSlots();
      // 队伍满员：holder 在阵上 → 先把 holder 下阵腾出一个空槽
      if (free.length === 0 && holderId && currentHeroIds.has(holderId)) {
        const holderEntry = currentHeroes.find((h) => h.heroId === holderId);
        if (holderEntry) {
          try {
            await send("hero_gobackbattle", { slot: holderEntry.position });
          } catch (err) {
            console.warn(`📎 腾位下阵 ${holderId} 失败:`, err.message);
            return -2;
          }
          await delay(COMMAND_DELAY);
          const idx = currentHeroes.findIndex(
            (h) => h.heroId === holderId && h.position === holderEntry.position,
          );
          if (idx >= 0) currentHeroes.splice(idx, 1);
          currentHeroIds.delete(holderId);
          free = getFreeSlots();
        }
      }

      if (free.length === 0) {
        console.warn(`📎 无空槽可放武将 ${heroId}`);
        return -2;
      }
      const slot = free[0];
      try {
        await send("hero_gointobattle", { heroId, slot });
        currentHeroes.push({ position: slot, heroId, artifactId: null, attachmentUid: null });
        currentHeroIds.add(heroId);
        return slot;
      } catch (err) {
        console.warn(`📎 武将 ${heroId} 临时上阵槽位 ${slot} 失败:`, err.message);
        return -2;
      }
    };

    // 把临时上阵的武将下阵；slot === -1 表示本来就在阵上，无需操作
    const cleanupSwap = async (heroId, slot) => {
      if (slot < 0) return;
      try {
        await send("hero_gobackbattle", { slot });
      } catch (err) {}
      await delay(COMMAND_DELAY);
      const idx = currentHeroes.findIndex((h) => h.heroId === heroId && h.position === slot);
      if (idx >= 0) currentHeroes.splice(idx, 1);
      currentHeroIds.delete(heroId);
    };

    for (const targetHero of targetHeroes) {
      if (!targetHero.attachmentUid || targetHero.attachmentUid === -1)
        continue;

      const currentHolderId = attachmentToHero[targetHero.attachmentUid];

      // 附件已在目标武将身上，无需交换
      if (currentHolderId === targetHero.heroId) continue;
      // 全角色扫描都找不到这个附件 → 可能已被卸下/消耗
      if (!currentHolderId) {
        const name = getHeroName(targetHero.heroId) || `武将${targetHero.heroId}`;
        console.warn(`📎 附件 ${targetHero.attachmentUid} 未在任何武将身上，${name} 的附件归位已跳过`);
        continue;
      }

      // hero_exchange 要求双方都在阵上。
      // 无论「都不在」「一个在一个不在」，都先把缺的补上空槽。
      // 满员时先把 holder 临时下阵腾位（holder 在阵上、target 不在的场景），
      // 之前的代码在这种情况下 getFreeSlots 返回空数组直接放弃，
      // 导致「无空槽可临时放置武将」。
      const tempHolderSlot = await placeForSwap(currentHolderId, null);
      if (tempHolderSlot === -2) {
        const name = getHeroName(targetHero.heroId) || `武将${targetHero.heroId}`;
        errors.push(`${name}：附件归位失败——无法将持有者临时上阵`);
        continue;
      }
      await delay(COMMAND_DELAY);

      const tempTargetSlot = await placeForSwap(targetHero.heroId, currentHolderId);
      if (tempTargetSlot === -2) {
        const name = getHeroName(targetHero.heroId) || `武将${targetHero.heroId}`;
        errors.push(`${name}：附件归位失败——无空槽可临时放置武将`);
        await cleanupSwap(currentHolderId, tempHolderSlot);
        continue;
      }
      await delay(COMMAND_DELAY);

      attachmentTouched = true;
      try {
        await send("hero_exchange", {
          heroId: currentHolderId,
          targetHeroId: targetHero.heroId,
        });
        // 交换成功：把附件归属更新到目标武将，后面的武将若引用同一附件能看到新位置
        attachmentToHero[targetHero.attachmentUid] = targetHero.heroId;
      } catch (err) {
        const hName = getHeroName(currentHolderId) || `武将${currentHolderId}`;
        const tName = getHeroName(targetHero.heroId) || `武将${targetHero.heroId}`;
        errors.push(`${tName} 附件交换失败（持有者: ${hName}）: ${err.message}`);
        console.warn(
          `📎 hero_exchange 失败: ${currentHolderId} → ${targetHero.heroId}`,
          err.message,
        );
      }
      await delay(COMMAND_DELAY);

      // 清理临时上阵：exchange 已完成（或失败），把临时拉上来的武将放回场下，
      // 恢复 currentHeroes / currentHeroIds 的准确性，避免污染后续站位阶段。
      // slot === -1 表示本来就在阵上，cleanupSwap 内部跳过不操作
      await cleanupSwap(currentHolderId, tempHolderSlot);
      await cleanupSwap(targetHero.heroId, tempTargetSlot);
    }

    if (attachmentTouched) {
      const data1 = await fetchLatestData();
      heroes = data1.heroes;
      currentWeaponId = data1.weaponId;
      currentPearlMap = data1.pearlMap;
      currentArtifactBooks = data1.artifactBooks;
      currentHeroes = getTeamHeroes(data1.teamInfo);
      currentHeroIds.clear();
      currentHeroes.forEach((h) => currentHeroIds.add(h.heroId));
    }
    markLineupProgress("附件归位", 1);
    perf.mark("附件归位");
    markLineupProgress("站位调整");
    ensureAlive("站位调整");

    // 站位分两趟，专治「上阵被拒 / 武将被顶下阵」。
    // 原来一趟里边下非目标武将、边把目标武将往槽位里塞：一旦目标槽位还被另一个
    // 「尚未轮到挪走的目标武将」占着，hero_gointobattle 就会被拒；更糟的是错位武将会先
    // goback 成功、再 gointo 失败，直接被甩在阵外且不再重试（表现就是有些武将/鱼灵上不了阵）。
    // 第一趟：把所有「不在自己目标槽位」的武将统统下阵——非目标武将下场，站错位的目标武将
    // 也先下场，目标槽位就此全部腾空；第二趟再逐个归位，此时不会再有任何碰撞。
    const targetPosById = new Map(
      targetHeroes.map((h) => [h.heroId, h.position]),
    );
    for (const hero of [...currentHeroes]) {
      ensureAlive("站位调整");
      if (targetPosById.get(hero.heroId) !== hero.position) {
        try {
          await send("hero_gobackbattle", { slot: hero.position });
        } catch (err) {}
        await delay(COMMAND_DELAY);
      }
    }
    markLineupProgress("站位调整", 0.4);

    // 下阵后重读一次真实队伍（t1 原本就有这步，上次为提速删掉了）：
    // 万一某条 goback 被限流/拒绝，这里拿到的是准确占位，第二趟才不会往还被人占着的槽位里塞；
    // 顺带把 heroes 刷新给后面的等级阶段，省得它再单独读一次
    const teamAfterClear = await fetchLatestData();
    heroes = teamAfterClear.heroes;
    currentHeroes = getTeamHeroes(teamAfterClear.teamInfo);
    const heroBySlot = new Map(
      currentHeroes.map((h) => [h.position, h.heroId]),
    );

    for (const targetHero of targetHeroes) {
      ensureAlive("站位调整");
      // 已经站在目标槽位 → 不动
      if (heroBySlot.get(targetHero.position) === targetHero.heroId) continue;

      // 还在阵上但站错了槽位（第一趟没下干净的残留）→ 先从当前槽位下阵
      const wrongSlot = [...heroBySlot.entries()].find(
        ([, id]) => id === targetHero.heroId,
      )?.[0];
      if (wrongSlot !== undefined) {
        try {
          await send("hero_gobackbattle", { slot: wrongSlot });
          heroBySlot.delete(wrongSlot);
        } catch (err) {}
        await delay(COMMAND_DELAY);
      }

      // 目标槽位仍被别的武将占着 → 先腾位，避免 gointo 被拒
      if (heroBySlot.has(targetHero.position)) {
        try {
          await send("hero_gobackbattle", { slot: targetHero.position });
          heroBySlot.delete(targetHero.position);
        } catch (err) {}
        await delay(COMMAND_DELAY);
      }

      try {
        await send("hero_gointobattle", {
          heroId: targetHero.heroId,
          slot: targetHero.position,
        });
        heroBySlot.set(targetHero.position, targetHero.heroId);
      } catch (err) {}
      await delay(COMMAND_DELAY);
    }
    markLineupProgress("站位调整", 1);
    perf.mark("站位调整");
    markLineupProgress("等级调整");
    ensureAlive("等级调整");

    // heroes 已经是站位阶段下阵后重读的那份（最新），等级直接拿它算差值，
    // 不用再为等级阶段单独读一次
    const levelTargets = targetHeroes.filter((h) => h.level && h.level > 0);
    let levelTouched = false;
    if (levelTargets.length > 0) {
      let levelApplied = 0;
      let rebornCount = 0;
      let done = 0;

      // 严格串行：一个武将内部「升到门槛 → 进阶 → 再升」本来就有先后依赖；
      // 武将之间看着互不相干，但发送队列是 50ms 一条的串行队列，并发提不了速，
      // 只会把速率顶到服务端限流线上（实测就是满屏 200400「操作太快」）
      for (const targetHero of levelTargets) {
        ensureAlive("等级调整");
        const name =
          getHeroName(targetHero.heroId) || `武将${targetHero.heroId}`;
        const heroData = heroes[String(targetHero.heroId)];
        // 读不到当前等级就跳过：原来按「1 级」起算，等于让一个满级武将从头补几千级
        if (!heroData || !Number.isFinite(Number(heroData.level))) {
          errors.push(`${name}：读不到当前等级，已跳过等级调整`);
        } else if (Number(heroData.level) !== targetHero.level) {
          const result = await applyHeroLevel(
            tokenId,
            targetHero.heroId,
            targetHero.level,
            Number(heroData.level),
            heroData.order || 0,
            targetHero.position,
            (level) =>
              markLineupProgress(
                "等级调整",
                (done + Math.min(1, level / targetHero.level)) /
                  levelTargets.length,
              ),
          );

          if (result.success) {
            levelApplied++;
            if (result.reborn) rebornCount++;
          } else {
            errors.push(`${name}：${result.message}`);
          }
        }

        done++;
        markLineupProgress("等级调整", done / levelTargets.length);
      }

      levelTouched = levelApplied > 0 || rebornCount > 0;
      if (levelApplied > 0) {
        message.success(
          `已应用 ${levelApplied} 个武将等级配置${
            rebornCount > 0
              ? `（其中 ${rebornCount} 个高于记录值，已重生后重升）`
              : ""
          }`,
        );
      }
    }
    markLineupProgress("等级调整", 1);
    perf.mark("等级调整");
    markLineupProgress("鱼灵鱼珠");
    ensureAlive("鱼灵鱼珠");

    const hasFishData = lineup.heroes.some((h) => h.pearlId || h.fishId);
    if (hasFishData) {
      // 重生会把身上的鱼灵一起卸下来，只有等级阶段真动过才需要重读；
      // 而且这里只要角色数据，不用连带读一份预设阵容
      const fishData = levelTouched
        ? await fetchRoleOnly()
        : {
            heroes,
            pearlMap: currentPearlMap,
            artifactBooks: currentArtifactBooks,
          };
      const currentHeroes = fishData.heroes;
      const pearlMap = fishData.pearlMap || {};
      const artifactBooks = fishData.artifactBooks || {};

      const artifactToHero = {};
      for (const [heroId, hero] of Object.entries(currentHeroes)) {
        if (hero.artifactId && hero.artifactId !== -1) {
          artifactToHero[hero.artifactId] = Number(heroId);
        }
      }

      const fishToArtifact = {};
      for (const [fishId, book] of Object.entries(artifactBooks)) {
        if (book.artifactId && book.artifactId !== -1) {
          // 按 key 原文建映射（key 可能是 4 位鱼灵类型码或完整 artifactId）
          fishToArtifact[Number(fishId)] = book.artifactId;
          // 同时按 key 前 4 位建映射：兜底覆盖 key 为完整 artifactId 的情况
          const prefix = Number(fishId.substring?.(0, 4) || fishId);
          if (prefix !== Number(fishId) && FishMap[prefix]) {
            fishToArtifact[prefix] = book.artifactId;
          }
        }
      }

      // 诊断日志：把目标鱼灵和映射结果打出来，方便定位哪些鱼查不到
      const unmappedFish = targetHeroes
        .filter((h) => h.fishId && !fishToArtifact[h.fishId])
        .map((h) => `${h.fishId}(${FishMap[h.fishId]?.name || "?"})`);
      if (unmappedFish.length > 0) {
        console.warn(
          `🐟 鱼灵映射未命中（将走兜底搜索）: ${unmappedFish.join(", ")}`,
          "artifactBooks keys:",
          Object.keys(artifactBooks),
        );
      }

      let fishApplied = 0;
      for (const targetHero of targetHeroes) {
        ensureAlive("鱼灵鱼珠");
        if (!targetHero.fishId && !targetHero.pearlId) continue;

        let artifactId = null;
        let pearlId = targetHero.pearlId || 0;

        if (targetHero.fishId) {
          artifactId = fishToArtifact[targetHero.fishId];
          // 直接映射查不到时，按 fishId（4 位鱼灵类型码）前缀在 artifactBooks 里搜索兜底。
          // 某些新鱼灵（如 1119-1123）的 book.artifactId 可能缺失或与英雄身上的对不上，
          // 导致 fishToArtifact 建不出来；但 artifactBooks 的 key 本身就是鱼灵类型码，可以直接命中。
          if (!artifactId) {
            const fishIdStr = String(targetHero.fishId);
            for (const [key, book] of Object.entries(artifactBooks)) {
              if (key === fishIdStr && book.artifactId && book.artifactId !== -1) {
                artifactId = book.artifactId;
                break;
              }
            }
            // key 也匹配不上时，用 key 前 4 位做模糊匹配（artifactBooks 可能以完整 artifactId 为 key）
            if (!artifactId) {
              for (const [key, book] of Object.entries(artifactBooks)) {
                if (
                  key.startsWith(fishIdStr) &&
                  book.artifactId &&
                  book.artifactId !== -1
                ) {
                  artifactId = book.artifactId;
                  break;
                }
              }
            }
          }
        }

        if (!artifactId && targetHero.pearlId) {
          const pearlData = pearlMap[targetHero.pearlId];
          if (pearlData?.artifactId && pearlData.artifactId !== -1) {
            artifactId = pearlData.artifactId;
          }
        }

        if (!artifactId) continue;

        const currentHolderId = artifactToHero[artifactId];

        if (currentHolderId === targetHero.heroId) {
          continue;
        }

        if (currentHolderId) {
          try {
            await send("artifact_unload", { heroId: currentHolderId });
          } catch (err) {}
          await delay(COMMAND_DELAY);
        }

        try {
          await send("artifact_load", {
            heroId: targetHero.heroId,
            itemId: artifactId,
            pearlId: pearlId,
          });
          fishApplied++;
        } catch (err) {}
        await delay(COMMAND_DELAY);
      }

      if (fishApplied > 0) {
        message.success(`已应用 ${fishApplied} 个鱼灵配置`);
      }

      let skillApplied = 0;
      // artifact_load 带 pearlId 会改鱼珠归属，只有真装过才需要重读 pearlMap
      const latestPearlMap =
        fishApplied > 0
          ? (await fetchRoleOnly()).pearlMap
          : fishData.pearlMap || {};

      const processedPearlIds = new Set();
      const pearlIdsToHandle = targetHeroes
        .filter((h) => h.pearlId)
        .map((h) => h.pearlId);

      for (const pearlId of pearlIdsToHandle) {
        if (processedPearlIds.has(pearlId)) continue;

        const targetHero = targetHeroes.find((h) => h.pearlId === pearlId);
        const currentPearlData = latestPearlMap[pearlId];
        const currentSkillId = currentPearlData?.skillId || null;
        const targetSkillId = targetHero?.skillId || null;

        if (!targetSkillId) {
          if (currentSkillId) {
            try {
              await send("pearl_unloadskill", { pearlId: pearlId });
              skillApplied++;
              processedPearlIds.add(pearlId);
            } catch (err) {}
            await delay(COMMAND_DELAY);
          }
          continue;
        }

        if (currentSkillId === targetSkillId) {
          continue;
        }

        const holderPearlId = Object.keys(latestPearlMap).find((pid) => {
          if (Number(pid) === pearlId) return false;
          const data = latestPearlMap[pid];
          return data?.skillId === targetSkillId;
        });

        if (holderPearlId && !processedPearlIds.has(Number(holderPearlId))) {
          try {
            await send("pearl_exchangeskill", {
              pearlId1: pearlId,
              pearlId2: Number(holderPearlId),
            });
            skillApplied += 2;
            processedPearlIds.add(pearlId);
            processedPearlIds.add(Number(holderPearlId));
          } catch (err) {}
          await delay(COMMAND_DELAY);
        } else {
          try {
            await send("pearl_replaceskill", {
              pearlId: pearlId,
              skillId: targetSkillId,
            });
            skillApplied++;
            processedPearlIds.add(pearlId);
          } catch (err) {}
          await delay(COMMAND_DELAY);
        }
      }

      if (skillApplied > 0) {
        message.success(`已切换 ${skillApplied} 个鱼珠技能`);
      }
    }
    markLineupProgress("鱼灵鱼珠", 1);
    perf.mark("鱼灵鱼珠");
    // 玩具（默认武器）在初始读取里就拿到了，不用再单独读一次预设阵容。
    // 排在科技之前：玩具只是一条命令的小事，先落地
    ensureAlive("玩具切换");
    if (
      lineup.weaponId !== undefined &&
      lineup.weaponId !== null &&
      currentWeaponId !== lineup.weaponId
    ) {
      try {
        // 前面鱼灵阶段可能已经发过不少写命令，走带退避的发送更稳
        await sendThrottled(tokenId, "lordweapon_changedefaultweapon", {
          weaponId: lineup.weaponId,
        });
        message.success(
          `玩具已切换为: ${weapon[lineup.weaponId] || lineup.weaponId}`,
        );
      } catch (err) {}
    }
    perf.mark("玩具");

    // 科技同步放在整轮最后：这是最慢（几百条 legion_research、动辄几分钟）、
    // 最容易撞限流甚至断连的阶段。排到最后，站位/等级/鱼灵/玩具都已经生效，
    // 即便科技中途被限流或断连，阵容主体也不受影响；
    // 重连后再点一次「应用」，科技按差值补做即可，已完成的不会重复发命令
    markLineupProgress("科技同步");
    ensureAlive("科技同步");

    if (
      lineup.legionResearch &&
      Object.keys(lineup.legionResearch).length > 0
    ) {
      const syncResult = await syncLegionResearch(
        tokenId,
        lineup.legionResearch,
        (ratio, note) => markLineupProgress("科技同步", ratio, note),
        currentLegionResearch,
      );
      if (syncResult.success) {
        if (syncResult.message !== "科技配置已匹配，无需调整") {
          message.success(syncResult.message);
        }
      } else if (syncResult.message) {
        errors.push(`科技同步：${syncResult.message}`);
      }
    }
    markLineupProgress("科技同步", 1);
    perf.mark("科技同步");

    // 收尾：refreshTeamInfo 会读一份应用后的完整数据，
    // 并把 allHeroesData / roleHeroesData / currentTeamInfo 一次写回界面缓存
    ensureAlive("收尾刷新");
    markLineupProgress("收尾刷新");
    lastRefreshTime = 0;
    await refreshTeamInfo();
    perf.mark("收尾刷新");

    if (errors.length > 0) {
      message.warning(
        `阵容已应用，但有 ${errors.length} 处需要留意:\n${errors.join("\n")}`,
      );
    } else {
      message.success(`阵容 "${lineup.name}" 已应用`);
    }
  } catch (error) {
    if (error?.connectionLost) {
      // 断线中断不等于全丢：等级和科技都是「读当前值只补差值」，
      // 重连后重新点一次应用就接着做剩下的，已经改好的不会重复发命令
      message.error(
        `${error.message}。重连后重新点一次「应用」即可续做，已完成的步骤不会重复发命令`,
      );
    } else {
      message.error(`应用阵容失败: ${error.message}`);
    }
  } finally {
    lineup.applying = false;
    state.value.isRunning = false;
    perf.done();
    finishLineupProgress();
  }
};

const showTechModal = (lineup) => {
  selectedTechData.value = lineup.legionResearch || null;
  techModalVisible.value = true;
};

const renameLineup = (index) => {
  const currentName = savedLineups.value[index].name;
  let newName = currentName;
  dialog.create({
    title: "重命名阵容",
    content: () =>
      h(NInput, {
        defaultValue: currentName,
        onInput: (val) => {
          newName = val;
        },
        placeholder: "请输入阵容名称",
      }),
    positiveText: "确定",
    negativeText: "取消",
    onPositiveClick: () => {
      if (newName && newName.trim()) {
        savedLineups.value[index].name = newName.trim();
        saveLineupsToStorage();
        message.success("阵容名称已更新");
      }
    },
  });
};

const deleteLineup = (index) => {
  dialog.warning({
    title: "删除阵容",
    content: `确定要删除阵容 "${savedLineups.value[index].name}" 吗？`,
    positiveText: "删除",
    negativeText: "取消",
    onPositiveClick: () => {
      savedLineups.value.splice(index, 1);
      saveLineupsToStorage();
      message.success("阵容已删除");
    },
  });
};

const exportLineups = async () => {
  const token = tokenStore.selectedToken;
  if (!token) {
    message.warning("请先选择Token");
    return;
  }

  const tokenId = token.id;
  const status = tokenStore.getWebSocketStatus(tokenId);
  if (status !== "connected") {
    message.error("WebSocket未连接，无法导出");
    return;
  }

  try {
    const roleInfo = await tokenStore.sendMessageWithPromise(
      tokenId,
      "role_getroleinfo",
      {},
    );
    const role = roleInfo?.role || roleInfo;
    const roleId = role?.roleId || role?.id;

    if (!roleId) {
      message.error("无法获取角色ID");
      return;
    }

    const exportData = {
      roleId: roleId,
      exportTime: Date.now(),
      lineups: savedLineups.value,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `阵容配置_${roleId}_${new Date().toLocaleDateString().replace(/\//g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);

    message.success(`已导出 ${savedLineups.value.length} 个阵容`);
  } catch (error) {
    message.error(`导出失败: ${error.message}`);
  }
};

const importLineups = async ({ file }) => {
  const token = tokenStore.selectedToken;
  if (!token) {
    message.warning("请先选择Token");
    return;
  }

  const tokenId = token.id;
  const status = tokenStore.getWebSocketStatus(tokenId);
  if (status !== "connected") {
    message.error("WebSocket未连接，无法导入");
    return;
  }

  try {
    const roleInfo = await tokenStore.sendMessageWithPromise(
      tokenId,
      "role_getroleinfo",
      {},
    );
    const role = roleInfo?.role || roleInfo;
    const currentRoleId = role?.roleId || role?.id;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const importData = JSON.parse(e.target.result);

        if (!importData.roleId || !importData.lineups) {
          message.error("无效的阵容文件格式");
          return;
        }

        const processImport = (lineupsToImport) => {
          const existingIds = new Set(savedLineups.value.map((l) => l.id));
          const newLineups = [];
          const duplicateLineups = [];

          for (const lineup of lineupsToImport) {
            if (lineup.id && existingIds.has(lineup.id)) {
              duplicateLineups.push(lineup);
            } else {
              newLineups.push({
                ...lineup,
                id: lineup.id || generateLineupId(),
                savedAt: Date.now(),
                applying: false,
              });
            }
          }

          if (duplicateLineups.length > 0) {
            dialog.warning({
              title: "发现重复阵容",
              content: `发现 ${duplicateLineups.length} 个已存在的阵容，是否覆盖？`,
              positiveText: "覆盖",
              negativeText: "跳过重复",
              onPositiveClick: () => {
                for (const dupLineup of duplicateLineups) {
                  const index = savedLineups.value.findIndex(
                    (l) => l.id === dupLineup.id,
                  );
                  if (index !== -1) {
                    savedLineups.value[index] = {
                      ...dupLineup,
                      savedAt: Date.now(),
                      applying: false,
                    };
                  }
                }
                savedLineups.value = [...savedLineups.value, ...newLineups];
                saveLineupsToStorage();
                message.success(
                  `已导入 ${newLineups.length + duplicateLineups.length} 个阵容`,
                );
              },
              onNegativeClick: () => {
                savedLineups.value = [...savedLineups.value, ...newLineups];
                saveLineupsToStorage();
                message.success(
                  `已导入 ${newLineups.length} 个阵容，跳过 ${duplicateLineups.length} 个重复`,
                );
              },
            });
          } else {
            savedLineups.value = [...savedLineups.value, ...newLineups];
            saveLineupsToStorage();
            message.success(`已导入 ${newLineups.length} 个阵容`);
          }
        };

        if (importData.roleId !== currentRoleId) {
          dialog.warning({
            title: "角色不匹配",
            content: `该阵容文件来自其他角色，是否继续导入？`,
            positiveText: "导入",
            negativeText: "取消",
            onPositiveClick: () => {
              processImport(importData.lineups);
            },
          });
        } else {
          processImport(importData.lineups);
        }
      } catch (parseError) {
        message.error("解析文件失败，请检查文件格式");
      }
    };
    reader.readAsText(file.file);
  } catch (error) {
    message.error(`导入失败: ${error.message}`);
  }
};

const switchTeam = async (teamId) => {
  if (teamId === currentTeamId.value) return;

  const token = tokenStore.selectedToken;
  if (!token) {
    message.warning("请先选择Token");
    return;
  }

  const tokenId = token.id;
  const status = tokenStore.getWebSocketStatus(tokenId);
  if (status !== "connected") {
    message.error("WebSocket未连接，无法切换阵容");
    return;
  }

  switchingTeamId.value = teamId;
  state.value.isRunning = true;

  const perf = createStageTimer(`切换阵容 ${teamId}`);
  beginLineupProgress(`切换到阵容 ${teamId}`, SWITCH_PROGRESS_STAGES);

  try {
    markLineupProgress("启用槽位");
    // presetteam_saveteam 是「启用这个槽位」，不是覆盖保存；
    // 已经 await 到响应了，原来那句固定 delay(500) 是白等
    await tokenStore.sendMessageWithPromise(
      tokenId,
      "presetteam_saveteam",
      { teamId },
      8000,
    );
    currentTeamId.value = teamId;
    markLineupProgress("启用槽位", 1);
    perf.mark("启用槽位");

    // 槽位数据由 refreshTeamInfo 一次读回，并写进界面缓存
    markLineupProgress("读取阵容数据");
    await refreshTeamInfo();
    markLineupProgress("读取阵容数据", 1);
    perf.mark("读取数据");

    message.success(`已切换到阵容 ${teamId}`);
  } catch (error) {
    message.error(`切换阵容失败: ${error.message}`);
  } finally {
    switchingTeamId.value = null;
    state.value.isRunning = false;
    perf.done();
    finishLineupProgress();
  }
};

watch(
  () => tokenStore.selectedToken,
  (newToken, oldToken) => {
    if (newToken && newToken.id !== oldToken?.id) {
      loadSavedLineups();
      currentTeamInfo.value = null;
      presetTeamData.value = null;
      allHeroesData.value = {};
      currentTeamId.value = 1;

      const status = tokenStore.getWebSocketStatus(newToken.id);
      if (status === "connected") {
        refreshTeamInfo();
      }
    }
  },
);

watch(
  () =>
    tokenStore.selectedToken
      ? tokenStore.getWebSocketStatus(tokenStore.selectedToken.id)
      : null,
  (newStatus, oldStatus) => {
    if (
      newStatus === "connected" &&
      oldStatus !== "connected" &&
      tokenStore.selectedToken
    ) {
      setTimeout(() => {
        refreshTeamInfo();
      }, 500);
    }
  },
);

onMounted(() => {
  loadSavedLineups();

  const token = tokenStore.selectedToken;
  if (token) {
    const status = tokenStore.getWebSocketStatus(token.id);
    if (status === "connected") {
      refreshTeamInfo();
    }
  }
});
</script>

<style scoped lang="scss">
.lineup-saver {
  min-height: 300px;
}

.lineup-container {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.toolbar {
  display: flex;
  gap: var(--spacing-sm);
  align-items: center;
}

/* 应用/切换阵容的进度条：贴在工具栏下方，不挤占阵容格子 */
.lineup-progress {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--spacing-xs) var(--spacing-sm);
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-small);

  .lineup-progress-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }

  .lineup-progress-stage {
    display: flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
  }

  /* 科技阶段的「128/440 条 · 约 3 分 40 秒」。
     那一段动辄几百条命令、要跑几分钟，没有计数看着就像卡死了 */
  .lineup-progress-note {
    font-style: normal;
    color: var(--text-tertiary);
    white-space: nowrap;
  }

  .lineup-progress-percent {
    color: var(--primary-color);
    font-weight: 600;
  }
}

.current-team-section {
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-medium);
  padding: var(--spacing-md);

  h4 {
    margin: 0 0 var(--spacing-sm) 0;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
  }

  .drag-tip {
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
    font-weight: normal;
  }
}

.heroes-grid {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
}

.hero-item {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  background: var(--bg-primary);
  border-radius: var(--border-radius-small);
  padding: var(--spacing-xs) var(--spacing-sm);
  width: 100%;
  transition: all 0.2s;
  cursor: grab;
  border: 2px solid transparent;

  &:hover {
    background: var(--primary-color-light);
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
  }

  &.dragging {
    opacity: 0.5;
    cursor: grabbing;
  }

  &.drag-over {
    border-color: var(--primary-color);
    background: var(--primary-color-light);
  }
}

.hero-actions {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  margin-left: auto;
  min-width: 60px;
  justify-content: center;
}

.hero-position {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--primary-color);
  color: white;
  font-size: 10px;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hero-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--bg-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.hero-placeholder {
  font-size: 12px;
  color: var(--text-secondary);
}

.hero-left {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  cursor: pointer;
}

.hero-avatar-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 100%;
}

.hero-name-small-inline {
  font-size: var(--font-size-xs);
  color: var(--text-primary);
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.hero-level-small-inline {
  font-size: 10px;
  color: white;
  font-weight: 600;
  white-space: nowrap;
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  padding: 2px 6px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(240, 147, 251, 0.3);
}

.hero-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  cursor: pointer;
  flex: 1;
}

.hero-header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
}

.hero-name {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--text-primary);
}

.hero-level {
  font-size: var(--font-size-xs);
  color: var(--text-accent);
  font-weight: 500;
}

.hero-fish {
  font-size: var(--font-size-xs);
  color: var(--primary-color);
  background: linear-gradient(
    135deg,
    rgba(114, 46, 209, 0.15) 0%,
    rgba(114, 46, 209, 0.08) 100%
  );
  border: 1px solid rgba(114, 46, 209, 0.2);
  padding: 4px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  align-self: flex-start;
  margin-bottom: 6px;
  font-weight: 500;
}

.hero-stats {
  font-size: var(--font-size-xs);
  color: var(--text-secondary);
  display: flex;
  flex-direction: column;
  gap: 3px;

  .stat-row {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  span {
    padding: 2px 6px;
    border-radius: 4px;
    font-weight: 500;
    white-space: nowrap;
    min-width: 90px;
    text-align: center;
  }

  .stat-power {
    background: linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%);
    color: white;
    font-size: 12px;
  }

  .stat-attack {
    background: linear-gradient(135deg, #ffa940 0%, #fa8c16 100%);
    color: white;
  }

  .stat-hp {
    background: linear-gradient(135deg, #52c41a 0%, #389e0d 100%);
    color: white;
  }

  .stat-speed {
    background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
    color: white;
  }
}

.hero-fish-skill-inline {
  background: linear-gradient(135deg, #52c41a 0%, #389e0d 100%);
  color: white;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
}

.hero-fish-slots-inline {
  display: inline-flex;
  gap: 3px;
  margin-left: 4px;
  padding-left: 6px;
  border-left: 1px solid rgba(114, 46, 209, 0.2);
}

.slot-dot-small {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3);
}

.hero-artifact {
  font-size: var(--font-size-xs);
}

.exchange-btn {
  flex-shrink: 0;
  width: 100%;
}

.remove-btn {
  flex-shrink: 0;
  width: 100%;
}

.saved-lineups-section {
  h4 {
    margin: 0 0 var(--spacing-sm) 0;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
}

.empty-tip {
  color: var(--text-tertiary);
  font-size: var(--font-size-sm);
  text-align: center;
  padding: var(--spacing-lg);
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-medium);
}

.saved-lineups-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}

.saved-lineup-item {
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-medium);
  padding: var(--spacing-sm);
}

.lineup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--spacing-xs);
}

.lineup-name {
  font-weight: var(--font-weight-medium);
  color: var(--text-primary);
}

.lineup-time {
  font-size: var(--font-size-xs);
  color: var(--text-tertiary);
}

.lineup-heroes {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-xs);
  margin-bottom: var(--spacing-sm);
}

.lineup-heroes-row {
  display: flex;
  gap: var(--spacing-md);
  justify-content: center;
  margin-bottom: var(--spacing-sm);
}

.lineup-hero-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 110px;
  padding: 8px 6px;
  background: var(--bg-secondary);
  border-radius: var(--border-radius-small);
}

.hero-avatar {
  width: 60px;
  height: 60px;
  border-radius: var(--border-radius-small);
  object-fit: cover;
  border: 2px solid var(--border-color);
}

.hero-avatar-placeholder {
  width: 60px;
  height: 60px;
  border-radius: var(--border-radius-small);
  background: var(--bg-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  color: var(--text-secondary);
  border: 2px solid var(--border-color);
}

.hero-info-small {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.hero-header-small {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  margin-bottom: 4px;
}

.hero-name-small {
  font-size: 13px;
  color: var(--text-primary);
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.hero-level-small {
  font-size: 12px;
  color: white;
  font-weight: 600;
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  padding: 2px 6px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(240, 147, 251, 0.3);
}

.hero-fish-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 4px;
  gap: 2px;
  background: linear-gradient(
    135deg,
    rgba(114, 46, 209, 0.12) 0%,
    rgba(114, 46, 209, 0.06) 100%
  );
  border: 1px solid rgba(114, 46, 209, 0.18);
  border-radius: 6px;
  padding: 4px 8px;
  width: 100%;
}

.hero-fish-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
  width: 100%;
}

.hero-stats-small {
  font-size: 10px;
  color: var(--text-secondary);
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;

  .stat-row-small {
    display: flex;
    justify-content: center;
    gap: 4px;
  }

  span {
    padding: 3px 5px;
    border-radius: 4px;
    font-weight: 500;
    white-space: nowrap;
    min-width: 70px;
    text-align: center;
  }

  .stat-power {
    background: linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%);
    color: white;
  }

  .stat-attack {
    background: linear-gradient(135deg, #ffa940 0%, #fa8c16 100%);
    color: white;
  }

  .stat-hp {
    background: linear-gradient(135deg, #52c41a 0%, #389e0d 100%);
    color: white;
  }

  .stat-speed {
    background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
    color: white;
  }
}

.hero-fish-name {
  font-size: 11px;
  color: var(--primary-color);
  font-weight: 500;
}

.hero-fish-skill-name {
  font-size: 10px;
  background: linear-gradient(135deg, #52c41a 0%, #389e0d 100%);
  color: white;
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: 4px;
  font-weight: 500;
}

.hero-fish-slots {
  display: flex;
  gap: 4px;
  justify-content: center;
  padding-top: 3px;
}

.lineup-actions {
  display: flex;
  gap: var(--spacing-xs);
}

.quick-switch-section {
  h4 {
    margin: 0 0 var(--spacing-sm) 0;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
}

.team-selector {
  display: flex;
  gap: var(--spacing-xs);
}

.refine-modal-content {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--spacing-md);
}

.equip-refine-section {
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-medium);
  padding: var(--spacing-sm);
}

.equip-header {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-sm);
  padding-bottom: var(--spacing-xs);
  border-bottom: 1px solid var(--border-light);
}

.equip-name {
  font-weight: var(--font-weight-medium);
  color: var(--text-primary);
}

.equip-level {
  font-size: var(--font-size-xs);
  color: var(--text-secondary);
}

.equip-bonus {
  font-size: var(--font-size-xs);
  color: var(--primary-color);
  margin-left: auto;
}

.slots-container {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
}

.slot-item {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-xs) var(--spacing-sm);
  background: var(--bg-primary);
  border-radius: var(--border-radius-small);
  border-left: 3px solid var(--border-light);

  &.locked {
    border-left-color: var(--primary-color);
    background: var(--primary-color-light);
  }

  &.color-1 {
    border-left-color: #ffffff;
    background: rgba(255, 255, 255, 0.1);
  }

  &.color-2 {
    border-left-color: #4caf50;
    background: rgba(76, 175, 80, 0.1);
  }

  &.color-3 {
    border-left-color: #2196f3;
    background: rgba(33, 150, 243, 0.1);
  }

  &.color-4 {
    border-left-color: #9c27b0;
    background: rgba(156, 39, 176, 0.1);
  }

  &.color-5 {
    border-left-color: #ff9800;
    background: rgba(255, 152, 0, 0.1);
  }

  &.color-6 {
    border-left-color: #f44336;
    background: rgba(244, 67, 54, 0.1);
  }
}

.slot-label {
  font-size: var(--font-size-xs);
  color: var(--text-secondary);
  min-width: 30px;
}

.slot-attr {
  flex: 1;
  display: flex;
  justify-content: space-between;
  font-size: var(--font-size-sm);
}

.attr-name {
  color: var(--text-primary);
}

.attr-value {
  color: var(--primary-color);
  font-weight: var(--font-weight-medium);
}

.slot-empty {
  flex: 1;
  color: var(--text-tertiary);
  font-size: var(--font-size-xs);
}

.no-equipment {
  text-align: center;
  color: var(--text-secondary);
  padding: var(--spacing-lg);
}

.exchange-modal-content {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}

.current-hero-info {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-medium);
}

.hero-filter-section {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-sm);

  .filter-label {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    flex-shrink: 0;
  }

  .filter-tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-xs);
  }
}

.hero-select-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: var(--spacing-sm);
  max-height: 400px;
  overflow-y: auto;
  padding: var(--spacing-xs);
}

.hero-select-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-xs);
  padding: var(--spacing-sm);
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-medium);
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;

  &:hover {
    background: var(--bg-secondary);
    transform: translateY(-2px);
  }

  &.selected {
    border-color: var(--primary-color);
    background: var(--primary-color-light);
  }

  &.quality-red {
    border-color: rgba(245, 34, 45, 0.3);

    &:hover {
      border-color: rgba(245, 34, 45, 0.6);
      background: rgba(245, 34, 45, 0.1);
    }

    &.selected {
      border-color: #f5222d;
      background: rgba(245, 34, 45, 0.15);
    }
  }

  &.quality-orange {
    border-color: rgba(250, 173, 20, 0.3);

    &:hover {
      border-color: rgba(250, 173, 20, 0.6);
      background: rgba(250, 173, 20, 0.1);
    }

    &.selected {
      border-color: #faad14;
      background: rgba(250, 173, 20, 0.15);
    }
  }

  &.quality-purple {
    border-color: rgba(114, 46, 209, 0.3);

    &:hover {
      border-color: rgba(114, 46, 209, 0.6);
      background: rgba(114, 46, 209, 0.1);
    }

    &.selected {
      border-color: #722ed1;
      background: rgba(114, 46, 209, 0.15);
    }
  }
}

.hero-select-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--bg-primary);
  display: flex;
  align-items: center;
  justify-content: center;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.hero-select-name {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--text-primary);
  text-align: center;
}

.hero-select-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: center;
}

.hero-artifact-id {
  font-size: var(--font-size-xs);
  color: var(--text-tertiary);
  margin-top: 2px;
}

.saved-lineups-modal-content {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.team-tabs {
  display: flex;
  gap: var(--spacing-xs);
  border-bottom: 1px solid var(--border-color);
  padding-bottom: var(--spacing-sm);
  justify-content: space-between;
  align-items: center;
}

.team-tabs-left {
  display: flex;
  gap: var(--spacing-xs);
}

.team-tabs-right {
  display: flex;
  gap: var(--spacing-xs);
}

.team-tab {
  padding: var(--spacing-xs) var(--spacing-sm);
  border-radius: var(--border-radius-medium);
  cursor: pointer;
  font-size: var(--font-size-sm);
  color: var(--text-secondary);
  transition: all 0.2s;

  &:hover {
    background: var(--bg-tertiary);
    color: var(--text-primary);
  }

  &.active {
    background: var(--primary-color);
    color: white;
  }
}

.tab-count {
  font-size: var(--font-size-xs);
  opacity: 0.8;
}

.lineups-list {
  max-height: 50vh;
  overflow-y: auto;
}

.lineup-card {
  background: var(--bg-tertiary);
  border-radius: var(--border-radius-medium);
  margin-bottom: var(--spacing-sm);
  overflow: hidden;
}

.lineup-title-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--spacing-sm);
  cursor: pointer;
  transition: background 0.2s;

  &:hover {
    background: var(--bg-secondary);
  }
}

.lineup-title-left {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
}

.expand-icon {
  font-size: var(--font-size-xs);
  color: var(--text-tertiary);
  width: 12px;
}

.lineup-name {
  font-weight: var(--font-weight-medium);
  color: var(--text-primary);
}

.lineup-time {
  font-size: var(--font-size-xs);
  color: var(--text-tertiary);
}

.lineup-weapon-tag {
  font-size: var(--font-size-xs);
  color: var(--primary-color);
  background: rgba(var(--primary-color-rgb, 0, 122, 255), 0.1);
  padding: 1px 6px;
  border-radius: var(--border-radius-small);
  margin-left: var(--spacing-xs);
}

.lineup-quick-actions {
  display: flex;
  gap: var(--spacing-xs);
}

.lineup-detail {
  padding: var(--spacing-sm);
  padding-top: 0;
  border-top: 1px solid var(--border-color);
}

.lineup-heroes-detail {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-xs);
  margin-bottom: var(--spacing-sm);
}

.lineup-hero-item {
  font-size: var(--font-size-sm);
  color: var(--text-secondary);
  background: var(--bg-secondary);
  padding: 2px 8px;
  border-radius: var(--border-radius-small);
}

.hero-pos {
  color: var(--text-tertiary);
}

.hero-name {
  color: var(--text-primary);
}

.hero-artifact {
  color: var(--primary-color);
  font-size: var(--font-size-xs);
}

.hero-fish-tag {
  color: var(--success-color);
  font-size: var(--font-size-xs);
  background: rgba(var(--success-color-rgb, 0, 128, 0), 0.1);
  padding: 1px 4px;
  border-radius: var(--border-radius-small);
  margin-left: 4px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.hero-fish-skill {
  color: var(--primary-color);
  font-weight: normal;
}

.hero-fish-slots {
  display: inline-flex;
  gap: 2px;
  margin-left: 4px;
}

.slot-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  display: inline-block;
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3);
}

.tech-modal-content {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.tech-type-section {
  border: 1px solid var(--border-color);
  border-radius: var(--border-radius);
  overflow: hidden;
}

.tech-type-header {
  background: var(--bg-secondary);
  padding: var(--spacing-xs) var(--spacing-sm);
  font-weight: bold;
  color: var(--primary-color);
}

.tech-items {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1px;
  background: var(--border-color);
}

.tech-item {
  display: flex;
  justify-content: space-between;
  padding: var(--spacing-xs) var(--spacing-sm);
  background: var(--bg-primary);
  font-size: var(--font-size-sm);
}

.tech-name {
  color: var(--text-secondary);
}

.tech-level {
  color: var(--text-primary);
  font-weight: 500;
}

.no-tech-data {
  text-align: center;
  color: var(--text-tertiary);
  padding: var(--spacing-lg);
}

.lineup-actions {
  display: flex;
  gap: var(--spacing-xs);
}

.no-lineup-tip {
  color: var(--text-tertiary);
  font-size: var(--font-size-sm);
  text-align: center;
  padding: var(--spacing-lg);
}
</style>
