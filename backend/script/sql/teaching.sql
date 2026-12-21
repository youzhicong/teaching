-- 独立教学库的首批示范课例。场景标识与前端模型注册表一一对应。
CREATE TABLE IF NOT EXISTS edu_lesson (
    lesson_id bigint NOT NULL PRIMARY KEY,
    scene varchar(32) NOT NULL UNIQUE,
    subject varchar(12) NOT NULL,
    stage varchar(8) NOT NULL,
    title varchar(50) NOT NULL,
    book varchar(64) NOT NULL,
    summary varchar(180) NOT NULL,
    published tinyint(1) NOT NULL DEFAULT 1,
    create_dept bigint, create_by bigint, create_time datetime DEFAULT CURRENT_TIMESTAMP,
    update_by bigint, update_time datetime
) ENGINE=InnoDB COMMENT='赣学实验室课例';

INSERT IGNORE INTO edu_lesson (lesson_id, scene, subject, stage, title, book, summary) VALUES
(1,'water','化学','初中','水分子的空间结构','人教版 · 九年级上册','转动球棍模型，观察两个氢原子与一个氧原子如何构成水分子。'),
(2,'pendulum','物理','高中','探究单摆的周期','高中物理 · 选择性必修第一册','改变摆长，观察摆球的运动，比较完成一次全振动所需的时间。'),
(3,'dna','生物','高中','DNA 双螺旋结构','高中生物学 · 必修二','沿着双螺旋观察两条长链，寻找碱基互补配对的规律。'),
(4,'cone','数学','高中','圆锥的体积','北师大版 · 高中立体几何','改变圆锥的高，将它与等底等高的圆柱进行比较。'),
(5,'lever','物理','初中','杠杆的平衡条件','沪粤版 · 八年级下册','移动右侧钩码，比较两侧力和力臂的乘积，找出杠杆平衡的位置。'),
(6,'peach','语文','初中','桃花源记 · 寻访桃源','统编版 · 八年级下册','跟随渔人的足迹，从桃花林到田园，体会移步换景的写法。'),
(7,'bridge','历史','初中','赵州桥的敞肩拱','统编版 · 中国古代史','观察大拱两侧的四个小拱，思考这种设计如何应对河水上涨。'),
(8,'green','政治','初中','绿色生活与垃圾分类','统编版 · 道德与法治','观察不同的生活废弃物，为班级的垃圾分类站选择投放桶。'),
(9,'square','数学','初中','勾股定理的面积证明','人教版 · 八年级下册','改变直角边的长度，对照三个正方形的面积，验证勾股定理。'),
(10,'cell','生物','初中','观察植物细胞','人教版 · 七年级上册','将植物细胞的结构逐层分离，辨认细胞壁、液泡和细胞核。'),
(11,'methane','化学','高中','甲烷的正四面体结构','高中化学 · 必修第二册','连接四个氢原子，观察碳原子在正四面体中的位置。'),
(12,'cliff','语文','高中','赤壁赋 · 江上明月','统编版 · 必修上册','把月升、舟行与水光联系起来，观察景物如何随叙述展开。'),
(13,'council','政治','高中','模拟社区民主协商','统编版 · 政治与法治','围绕社区空地的使用，听取不同意见，为公共空间设计折中方案。'),
(14,'print','历史','高中','活字印刷的工序','统编版 · 中外历史纲要（上）','从单字排列到纸面成文，观察活字如何反复利用。');

INSERT IGNORE INTO sys_menu (menu_id,menu_name,parent_id,order_num,path,component,menu_type,perms,icon,create_time) VALUES
(1860000000000000001,'教学管理',0,0,'teaching',NULL,'M','','education',NOW()),
(1860000000000000002,'实验课例',1860000000000000001,1,'lesson','teaching/lesson/index','C','teaching:lesson:list','example',NOW()),
(1860000000000000003,'编辑课例',1860000000000000002,1,'',NULL,'F','teaching:lesson:edit','#',NOW());

-- 教学演示未运行 Snail AI、工作流，也没有适配代码生成编辑器。保留菜单记录，关闭这些入口。
UPDATE sys_menu SET status = '1'
WHERE path IN ('aichat','workflow','task') AND parent_id = 0
   OR component IN ('tool/gen/editTable','tool/gen/index');
